import { apiRequest, escapeHtml, FORMAT_LABELS, formatRuDateTime, renderStars, showToast } from '../api.js';
import { mountPageShell, renderDbNoticeHtml } from '../layout.js';

const rootEl = document.getElementById('profile-root');
let session = null;
let activeTab = 'favorites';
let favorites = [];
let projects = [];
let myReviews = [];

function renderGuestGate() {
  rootEl.innerHTML = `
    <div class="folio-card" style="max-width:560px;margin:32px auto;padding:36px;text-align:center;">
      <span class="folio-eyebrow">Требуется авторизация</span>
      <h1 class="folio-title" style="font-size:32px;margin-top:16px;">Личный кабинет</h1>
      <p class="folio-subtitle" style="margin:12px auto 24px;">
        Сейчас вы просматриваете сайт в роли <strong>Гость</strong>. Войдите или зарегистрируйтесь, чтобы управлять избранными изданиями, 3D-сценами и своими отзывами.
      </p>
      <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <a href="/auth.html" class="folio-btn folio-btn-primary">Войти / Регистрация</a>
        <a href="/catalog.html" class="folio-btn folio-btn-outline">Перейти в каталог</a>
      </div>
    </div>
  `;
}

function renderProfile() {
  const u = session.user;
  const roleLabel = u.role === 'admin' ? 'Администратор' : 'Авторизованный пользователь';
  const roleCls = u.role === 'admin' ? 'folio-role-admin' : 'folio-role-user';

  let tabBody = '';
  if (activeTab === 'favorites') {
    tabBody = favorites.length === 0
      ? `<div class="folio-card-flat" style="padding:36px;text-align:center;color:var(--folio-muted);">Избранных изданий пока нет. <a href="/catalog.html" style="color:var(--folio-green);font-weight:600;">Открыть каталог</a></div>`
      : `<div class="folio-grid">
          ${favorites
            .map(
              (ed) => `
            <article class="folio-book-card">
              <a href="/edition.html?slug=${encodeURIComponent(ed.slug)}" class="folio-book-cover-wrap">
                <img src="${escapeHtml(ed.image_url)}" alt="${escapeHtml(ed.title)}" />
              </a>
              <div style="padding:16px;display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:12px;color:var(--folio-muted);">${escapeHtml(ed.category_name)} · ${escapeHtml(FORMAT_LABELS[ed.format] || ed.format)}</div>
                <strong style="font-size:17px;">${escapeHtml(ed.title)}</strong>
                <div style="display:flex;gap:8px;margin-top:6px;">
                  <a href="/studio.html?preset=flip&edition=${encodeURIComponent(ed.slug)}" class="folio-btn folio-btn-primary folio-btn-sm" style="flex:1">Читать в 3D</a>
                  <button type="button" data-unfav="${ed.id}" class="folio-btn folio-btn-danger folio-btn-sm">Убрать</button>
                </div>
              </div>
            </article>
          `
            )
            .join('')}
        </div>`;
  } else if (activeTab === 'projects') {
    tabBody = projects.length === 0
      ? `<div class="folio-card-flat" style="padding:36px;text-align:center;color:var(--folio-muted);">Сохранённых 3D-сцен пока нет. Откройте <a href="/studio.html?preset=flip" style="color:var(--folio-green);font-weight:600;">3D-Студию</a> и нажмите «Сохранить сцену в БД».</div>`
      : `<div class="folio-table-wrap">
          <table class="folio-table">
            <thead>
              <tr><th>Название сцены</th><th>Пресет</th><th>Формат</th><th>Издание</th><th>Обновлено</th><th>Действия</th></tr>
            </thead>
            <tbody>
              ${projects
                .map(
                  (p) => `
                <tr>
                  <td><strong>${escapeHtml(p.name)}</strong></td>
                  <td class="folio-mono">${escapeHtml(p.preset)}</td>
                  <td class="folio-mono">${escapeHtml(p.aspect_ratio)}</td>
                  <td>${escapeHtml(p.edition_title || '—')}</td>
                  <td class="folio-mono" style="font-size:12px;color:var(--folio-muted);">${formatRuDateTime(p.updated_at)}</td>
                  <td style="display:flex;gap:6px;">
                    <a href="/studio.html?preset=${encodeURIComponent(p.preset)}${p.edition_slug ? `&edition=${encodeURIComponent(p.edition_slug)}` : ''}&aspect=${encodeURIComponent(p.aspect_ratio)}" class="folio-btn folio-btn-primary folio-btn-sm">Открыть</a>
                    <button type="button" data-del-proj="${p.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>`;
  } else {
    tabBody = myReviews.length === 0
      ? `<div class="folio-card-flat" style="padding:36px;text-align:center;color:var(--folio-muted);">Вы ещё не оставили ни одного отзыва.</div>`
      : `<div style="display:flex;flex-direction:column;gap:12px;">
          ${myReviews
            .map(
              (r) => `
            <article class="folio-card-flat" style="padding:18px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
                <a href="/edition.html?slug=${encodeURIComponent(r.edition_slug)}" style="font-weight:700;color:var(--folio-green);">${escapeHtml(r.edition_title)}</a>
                <span class="folio-mono" style="font-size:12px;color:var(--folio-muted);">${formatRuDateTime(r.created_at)}</span>
              </div>
              <div class="folio-stars">${renderStars(r.rating)} <span style="font-size:12px;color:var(--folio-muted);">(${r.rating}/5) · ${r.status === 'published' ? 'Опубликован' : 'Скрыт модератором'}</span></div>
              <p style="font-size:14px;line-height:1.5;">${escapeHtml(r.comment)}</p>
              <div>
                <button type="button" data-del-rev="${r.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить отзыв</button>
              </div>
            </article>
          `
            )
            .join('')}
        </div>`;
  }

  rootEl.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:28px;">
      <div>
        <span class="folio-role-badge ${roleCls}">${roleLabel}</span>
        <h1 class="folio-title" style="margin-top:10px;">${escapeHtml(u.full_name)}</h1>
        <p class="folio-subtitle" style="margin-top:6px;">${escapeHtml(u.email)} ${u.student_group ? `· Группа: ${escapeHtml(u.student_group)}` : ''}</p>
      </div>
      ${u.role === 'admin' ? `<a href="/admin.html" class="folio-btn folio-btn-ochre">Открыть админ-панель →</a>` : ''}
    </div>

    <div class="folio-kpi-grid" style="margin-bottom:24px;">
      <div class="folio-kpi"><div class="folio-kpi-val">${favorites.length}</div><div class="folio-kpi-label">В избранном</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val">${projects.length}</div><div class="folio-kpi-label">3D-сцен в БД</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val">${myReviews.length}</div><div class="folio-kpi-label">Моих отзывов</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val" style="font-size:20px;padding-top:6px;">${escapeHtml(u.role.toUpperCase())}</div><div class="folio-kpi-label">Права доступа</div></div>
    </div>

    <form id="profile-edit-form" class="folio-card-flat" style="padding:20px;margin-bottom:28px;">
      <h2 style="font-size:17px;font-weight:700;margin-bottom:14px;">Данные профиля</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;align-items:end;">
        <div>
          <label class="folio-label" for="prof-name">Имя и фамилия</label>
          <input id="prof-name" class="folio-input" type="text" required value="${escapeHtml(u.full_name)}" />
        </div>
        <div>
          <label class="folio-label" for="prof-group">Учебная группа / должность</label>
          <input id="prof-group" class="folio-input" type="text" value="${escapeHtml(u.student_group || '')}" />
        </div>
        <div>
          <button type="submit" class="folio-btn folio-btn-primary">Сохранить изменения</button>
        </div>
      </div>
    </form>

    <div class="folio-tabs" style="margin-bottom:20px;">
      <button type="button" data-tab="favorites" class="folio-tab ${activeTab === 'favorites' ? 'is-active' : ''}">Избранное (${favorites.length})</button>
      <button type="button" data-tab="projects" class="folio-tab ${activeTab === 'projects' ? 'is-active' : ''}">Мои 3D-сцены (${projects.length})</button>
      <button type="button" data-tab="reviews" class="folio-tab ${activeTab === 'reviews' ? 'is-active' : ''}">Мои отзывы (${myReviews.length})</button>
    </div>

    ${tabBody}
  `;

  document.getElementById('profile-edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: {
          full_name: document.getElementById('prof-name').value.trim(),
          student_group: document.getElementById('prof-group').value.trim(),
        },
      });
      session.user = res.user;
      showToast('Профиль обновлён', 'success');
      renderProfile();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  rootEl.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      activeTab = b.dataset.tab;
      renderProfile();
    });
  });

  rootEl.querySelectorAll('[data-unfav]').forEach((b) => {
    b.addEventListener('click', async () => {
      await apiRequest(`/api/favorites/${b.dataset.unfav}`, { method: 'DELETE' });
      showToast('Удалено из избранного', 'success');
      await loadData();
    });
  });

  rootEl.querySelectorAll('[data-del-proj]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить эту сохранённую 3D-сцену?')) return;
      await apiRequest(`/api/projects/${b.dataset.delProj}`, { method: 'DELETE' });
      showToast('Сцена удалена', 'success');
      await loadData();
    });
  });

  rootEl.querySelectorAll('[data-del-rev]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить отзыв?')) return;
      await apiRequest(`/api/reviews/${b.dataset.delRev}`, { method: 'DELETE' });
      showToast('Отзыв удалён', 'success');
      await loadData();
    });
  });
}

async function loadData() {
  const [fRes, pRes, rRes] = await Promise.all([
    apiRequest('/api/favorites'),
    apiRequest('/api/projects'),
    apiRequest('/api/reviews/my'),
  ]);
  favorites = fRes.favorites || [];
  projects = pRes.projects || [];
  myReviews = rRes.reviews || [];
  renderProfile();
}

async function init() {
  session = await mountPageShell({ active: 'profile' });
  if (!session.dbConnected) {
    rootEl.innerHTML = renderDbNoticeHtml(session.dbError);
    return;
  }
  if (!session.user) {
    renderGuestGate();
    return;
  }
  try {
    await loadData();
  } catch (err) {
    rootEl.innerHTML = renderDbNoticeHtml(err.message);
  }
}

init();
