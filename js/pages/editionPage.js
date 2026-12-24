import { apiRequest, escapeHtml, FORMAT_LABELS, formatRuDateTime, renderStars, showToast } from '../api.js';
import { mountPageShell, renderDbNoticeHtml } from '../layout.js';

const rootEl = document.getElementById('edition-root');
let session = null;
let currentEdition = null;
let currentReviews = [];

const params = new URLSearchParams(window.location.search);
const targetKey = params.get('id') || params.get('slug') || 'agronomy-manual';

function renderEdition() {
  if (!currentEdition) return;
  const ed = currentEdition;
  const canReview = Boolean(session?.user);
  const isAdmin = session?.user?.role === 'admin';
  const ratingBadge = ed.avg_rating !== null
    ? `<span class="folio-stars">${renderStars(ed.avg_rating)}</span> <strong>${ed.avg_rating.toFixed(1)}</strong>`
    : 'Без оценок';

  const reviewsHtml = currentReviews.length === 0
    ? `<div class="folio-card-flat" style="padding:24px;color:var(--folio-muted);text-align:center;">Пока нет отзывов. ${canReview ? 'Оставьте первый отзыв ниже.' : 'Войдите, чтобы оставить первый отзыв.'}</div>`
    : currentReviews
        .map(
          (r) => `
        <article class="folio-card-flat" style="padding:18px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <div>
              <strong style="font-size:14.5px;">${escapeHtml(r.author_name)}</strong>
              ${r.author_group ? `<span style="font-size:12px;color:var(--folio-muted);margin-left:6px;">${escapeHtml(r.author_group)}</span>` : ''}
              ${r.status === 'hidden' ? `<span class="folio-role-badge folio-role-admin" style="margin-left:8px;">Скрыт</span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--folio-muted);" class="folio-mono">${formatRuDateTime(r.created_at)}</div>
          </div>
          <div class="folio-stars">${renderStars(r.rating)} <span style="color:var(--folio-muted);font-size:12px;">(${r.rating}/5)</span></div>
          <p style="font-size:14px;line-height:1.55;color:var(--folio-ink);">${escapeHtml(r.comment)}</p>
          ${r.can_edit
            ? `<div style="display:flex;gap:8px;margin-top:4px;">
                 <button type="button" data-del-review="${r.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>
               </div>`
            : ''}
        </article>
      `
        )
        .join('');

  rootEl.innerHTML = `
    <div style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;">
      <a href="/catalog.html" class="folio-btn folio-btn-outline folio-btn-sm">← Назад в каталог</a>
      ${isAdmin ? `<a href="/admin.html#editions" class="folio-btn folio-btn-ochre folio-btn-sm">Управлять в админ-панели</a>` : ''}
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:28px;align-items:start;">
      <div class="folio-card" style="overflow:hidden;">
        <div style="position:relative;aspect-ratio:4/5;background:${escapeHtml(ed.cover_color)};">
          <img src="${escapeHtml(ed.image_url)}" alt="${escapeHtml(ed.title)}" style="width:100%;height:100%;object-fit:cover;" />
        </div>
        <div style="padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid var(--folio-border);">
          <span style="font-size:12.5px;color:var(--folio-muted);">Палитра 3D-макета:</span>
          <div style="display:flex;gap:6px;">
            ${[ed.cover_color, ed.spine_color, ed.page_color, ed.accent_color]
              .map((c) => `<span title="${escapeHtml(c)}" style="width:20px;height:20px;border-radius:9999px;border:1px solid rgba(0,0,0,0.18);background:${escapeHtml(c)};"></span>`)
              .join('')}
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <div>
          <span class="folio-eyebrow">${escapeHtml(ed.category_name)}</span>
          <h1 class="folio-title" style="margin-top:12px;">${escapeHtml(ed.title)}</h1>
          <p style="font-size:18px;color:var(--folio-muted);margin-top:8px;">${escapeHtml(ed.subtitle)}</p>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:14px;">
          <span>${ratingBadge} <span style="color:var(--folio-muted);">(${ed.reviews_count} отз.)</span></span>
          <span style="color:var(--folio-muted);">·</span>
          <span class="folio-mono" style="color:var(--folio-muted);">${ed.views_count} просмотров</span>
        </div>

        <p style="font-size:15px;line-height:1.65;color:var(--folio-ink);">${escapeHtml(ed.description || 'Описание готовится к публикации.')}</p>

        <div class="folio-card-flat" style="padding:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;font-size:13.5px;">
          <div><div style="color:var(--folio-muted);font-size:12px;">Формат</div><strong>${escapeHtml(FORMAT_LABELS[ed.format] || ed.format)}</strong></div>
          <div><div style="color:var(--folio-muted);font-size:12px;">Выпуск / курс</div><strong>${escapeHtml(ed.issue || '—')}</strong></div>
          <div><div style="color:var(--folio-muted);font-size:12px;">Год издания</div><strong class="folio-mono">${ed.publication_year}</strong></div>
          <div><div style="color:var(--folio-muted);font-size:12px;">Объём</div><strong class="folio-mono">${ed.page_count} стр.</strong></div>
          <div><div style="color:var(--folio-muted);font-size:12px;">ISBN</div><strong class="folio-mono">${escapeHtml(ed.isbn || '—')}</strong></div>
          <div><div style="color:var(--folio-muted);font-size:12px;">Корешок</div><strong>${escapeHtml(ed.spine_text || ed.title)}</strong></div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <a href="/studio.html?preset=flip&edition=${encodeURIComponent(ed.slug)}" class="folio-btn folio-btn-primary">Открыть и читать в 3D →</a>
          <a href="/studio.html?preset=grid&edition=${encodeURIComponent(ed.slug)}" class="folio-btn folio-btn-dark">В 3D-Студию</a>
          <button type="button" id="ed-fav-btn" class="folio-btn ${ed.is_favorite ? 'folio-btn-ochre' : 'folio-btn-outline'}">
            ${ed.is_favorite ? '★ В избранном' : '☆ В избранное'}
          </button>
        </div>
      </div>
    </div>

    <section style="margin-top:48px;">
      <h2 style="font-size:26px;font-weight:700;letter-spacing:-0.03em;margin-bottom:18px;">
        Отзывы и оценки <span class="folio-title-serif">читателей</span>
      </h2>

      ${canReview
        ? `
          <form id="review-form" class="folio-card-flat" style="padding:20px;margin-bottom:20px;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">
              <label class="folio-label" for="rev-rating" style="margin:0;">Ваша оценка:</label>
              <select id="rev-rating" class="folio-select" style="max-width:180px;">
                <option value="5">5 — Отлично</option>
                <option value="4">4 — Хорошо</option>
                <option value="3">3 — Нормально</option>
                <option value="2">2 — Слабо</option>
                <option value="1">1 — Не понравилось</option>
              </select>
            </div>
            <div>
              <label class="folio-label" for="rev-comment">Текст отзыва</label>
              <textarea id="rev-comment" class="folio-textarea" required minlength="3" maxlength="2000" placeholder="Поделитесь впечатлением о материале и 3D-схемах..."></textarea>
            </div>
            <div>
              <button type="submit" class="folio-btn folio-btn-primary">Опубликовать отзыв</button>
            </div>
          </form>
        `
        : `
          <div class="folio-alert folio-alert-info" style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
            <span>Вы просматриваете страницу как <strong>Гость</strong>. Чтобы оставлять отзывы и добавлять издания в избранное, войдите в аккаунт.</span>
            <a href="/auth.html" class="folio-btn folio-btn-primary folio-btn-sm">Войти / Регистрация</a>
          </div>
        `}

      <div style="display:flex;flex-direction:column;gap:12px;">
        ${reviewsHtml}
      </div>
    </section>
  `;

  document.title = `${ed.title} — Фолио`;

  document.getElementById('ed-fav-btn').addEventListener('click', async () => {
    if (!session?.user) {
      showToast('Войдите в систему, чтобы сохранять в избранное', 'error');
      window.setTimeout(() => { window.location.href = '/auth.html'; }, 700);
      return;
    }
    try {
      await apiRequest(`/api/favorites/${ed.id}`, { method: ed.is_favorite ? 'DELETE' : 'POST' });
      currentEdition.is_favorite = !ed.is_favorite;
      showToast(currentEdition.is_favorite ? 'Добавлено в избранное' : 'Удалено из избранного', 'success');
      renderEdition();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  const revForm = document.getElementById('review-form');
  if (revForm) {
    revForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rating = Number(document.getElementById('rev-rating').value);
      const comment = document.getElementById('rev-comment').value.trim();
      try {
        await apiRequest(`/api/editions/${ed.id}/reviews`, {
          method: 'POST',
          body: { rating, comment },
        });
        showToast('Отзыв опубликован', 'success');
        await loadEdition(false);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  rootEl.querySelectorAll('[data-del-review]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Удалить этот отзыв?')) return;
      try {
        await apiRequest(`/api/reviews/${btn.dataset.delReview}`, { method: 'DELETE' });
        showToast('Отзыв удалён', 'success');
        await loadEdition(false);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function loadEdition(track = true) {
  try {
    const data = await apiRequest(`/api/editions/${encodeURIComponent(targetKey)}${track ? '' : '?track=0'}`);
    currentEdition = data.edition;
    currentReviews = data.reviews || [];
    renderEdition();
  } catch (err) {
    rootEl.innerHTML = `
      ${renderDbNoticeHtml(err.message)}
      <a href="/catalog.html" class="folio-btn folio-btn-outline">← Вернуться в каталог</a>
    `;
  }
}

async function init() {
  session = await mountPageShell({ active: 'catalog' });
  await loadEdition(true);
}

init();
