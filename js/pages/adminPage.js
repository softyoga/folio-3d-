import { apiRequest, escapeHtml, FORMAT_LABELS, formatRuDateTime, renderStars, showToast } from '../api.js';
import { mountPageShell, renderDbNoticeHtml } from '../layout.js';

const rootEl = document.getElementById('admin-root');
let session = null;
let activeTab = window.location.hash.replace('#', '') || 'editions';
let statsData = null;
let editions = [];
let categories = [];
let users = [];
let roles = [];
let reviews = [];
let logs = [];
let editionSearch = '';

const COVER_OPTIONS = [
  '/assets/images/cover_agronomy.jpg',
  '/assets/images/cover_agrotech.jpg',
  '/assets/images/cover_botany.jpg',
  '/assets/images/cover_veterinary.jpg',
  '/assets/images/cover_greenhouse.jpg',
  '/assets/images/cover_oak_campus.jpg',
];

function renderAccessDenied() {
  const isGuest = !session?.user;
  rootEl.innerHTML = `
    <div class="folio-card" style="max-width:600px;margin:40px auto;padding:36px;text-align:center;">
      <span class="folio-role-badge folio-role-admin">Доступ ограничен (RBAC)</span>
      <h1 class="folio-title" style="font-size:32px;margin-top:16px;">Панель администратора</h1>
      <p class="folio-subtitle" style="margin:12px auto 24px;">
        ${isGuest
          ? 'Вы вошли как <strong>Гость</strong>. Для доступа к управлению данными PostgreSQL войдите под учётной записью администратора.'
          : `Ваша текущая роль: <strong>${escapeHtml(session.user.role_name)} (${escapeHtml(session.user.role)})</strong>. Раздел доступен только роли <strong>admin</strong>.`}
      </p>
      <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <a href="/auth.html" class="folio-btn folio-btn-primary">Войти как администратор</a>
        <a href="/catalog.html" class="folio-btn folio-btn-outline">В каталог</a>
      </div>
    </div>
  `;
}

function openModal(title, innerHtml, onMount) {
  const existing = document.getElementById('folio-admin-modal');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'folio-admin-modal';
  backdrop.className = 'folio-modal-backdrop';
  backdrop.innerHTML = `
    <div class="folio-modal" role="dialog" aria-modal="true">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:12px;">
        <h2 style="font-size:21px;font-weight:700;letter-spacing:-0.02em;">${escapeHtml(title)}</h2>
        <button type="button" data-close-modal="1" class="folio-btn folio-btn-outline folio-btn-sm">✕</button>
      </div>
      ${innerHtml}
    </div>
  `;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', close));
  if (typeof onMount === 'function') onMount(backdrop, close);
}

function openEditionModal(ed = null) {
  const isEdit = Boolean(ed);
  const v = ed || {
    title: '',
    subtitle: '',
    issue: '',
    spine_text: '',
    description: '',
    category_id: categories[0]?.id || '',
    format: 'hardcover',
    layout_style: 'swiss',
    scheme_topic: 'agronomy',
    image_url: COVER_OPTIONS[0],
    spread_image_url: COVER_OPTIONS[5],
    cover_color: '#1F5E3B',
    spine_color: '#143D26',
    page_color: '#F6F3EB',
    text_color: '#FBF8F1',
    accent_color: '#B4691E',
    publication_year: 2026,
    page_count: 160,
    isbn: '',
    is_featured: false,
    is_published: true,
  };

  openModal(
    isEdit ? `Редактирование: ${v.title}` : 'Новое издание',
    `
      <form id="modal-ed-form" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
          <div><label class="folio-label">Название *</label><input name="title" class="folio-input" required minlength="2" value="${escapeHtml(v.title)}" /></div>
          <div><label class="folio-label">Категория *</label>
            <select name="category_id" class="folio-select" required>
              ${categories.map((c) => `<option value="${c.id}" ${Number(v.category_id) === Number(c.id) ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div><label class="folio-label">Подзаголовок</label><input name="subtitle" class="folio-input" value="${escapeHtml(v.subtitle)}" /></div>
          <div><label class="folio-label">Выпуск / курс</label><input name="issue" class="folio-input" value="${escapeHtml(v.issue)}" /></div>
          <div><label class="folio-label">Формат</label>
            <select name="format" class="folio-select">
              ${Object.entries(FORMAT_LABELS).map(([k, lbl]) => `<option value="${k}" ${v.format === k ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
          </div>
          <div><label class="folio-label">Обложка</label>
            <select name="image_url" class="folio-select">
              ${COVER_OPTIONS.map((url) => `<option value="${url}" ${v.image_url === url ? 'selected' : ''}>${url.split('/').pop()}</option>`).join('')}
            </select>
          </div>
          <div><label class="folio-label">Год</label><input name="publication_year" type="number" min="1900" max="2100" class="folio-input" value="${v.publication_year}" /></div>
          <div><label class="folio-label">Страниц</label><input name="page_count" type="number" min="1" max="5000" class="folio-input" value="${v.page_count}" /></div>
          <div><label class="folio-label">ISBN</label><input name="isbn" class="folio-input" value="${escapeHtml(v.isbn)}" /></div>
          <div><label class="folio-label">Тема 3D-схем</label>
            <select name="scheme_topic" class="folio-select">
              ${['agronomy', 'agrotech', 'botany', 'veterinary', 'greenhouse', 'campus'].map((t) => `<option value="${t}" ${v.scheme_topic === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          <div><label class="folio-label">Обложка</label><input name="cover_color" type="color" class="folio-input" style="height:40px;padding:4px;" value="${escapeHtml(v.cover_color)}" /></div>
          <div><label class="folio-label">Корешок</label><input name="spine_color" type="color" class="folio-input" style="height:40px;padding:4px;" value="${escapeHtml(v.spine_color)}" /></div>
          <div><label class="folio-label">Страницы</label><input name="page_color" type="color" class="folio-input" style="height:40px;padding:4px;" value="${escapeHtml(v.page_color)}" /></div>
          <div><label class="folio-label">Акцент</label><input name="accent_color" type="color" class="folio-input" style="height:40px;padding:4px;" value="${escapeHtml(v.accent_color)}" /></div>
        </div>
        <div><label class="folio-label">Текст корешка</label><input name="spine_text" class="folio-input" value="${escapeHtml(v.spine_text)}" /></div>
        <div><label class="folio-label">Описание</label><textarea name="description" class="folio-textarea">${escapeHtml(v.description)}</textarea></div>
        <div style="display:flex;gap:18px;font-size:13.5px;">
          <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;"><input type="checkbox" name="is_published" ${v.is_published ? 'checked' : ''} /> Опубликовано</label>
          <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;"><input type="checkbox" name="is_featured" ${v.is_featured ? 'checked' : ''} /> Рекомендовано на главной</label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;padding-top:8px;">
          <button type="button" data-close-modal="1" class="folio-btn folio-btn-outline">Отмена</button>
          <button type="submit" class="folio-btn folio-btn-primary">${isEdit ? 'Сохранить изменения' : 'Создать издание'}</button>
        </div>
      </form>
    `,
    (backdrop, close) => {
      backdrop.querySelector('#modal-ed-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = {
          title: fd.get('title'),
          category_id: Number(fd.get('category_id')),
          subtitle: fd.get('subtitle'),
          issue: fd.get('issue'),
          format: fd.get('format'),
          image_url: fd.get('image_url'),
          publication_year: Number(fd.get('publication_year')),
          page_count: Number(fd.get('page_count')),
          isbn: fd.get('isbn'),
          scheme_topic: fd.get('scheme_topic'),
          cover_color: fd.get('cover_color'),
          spine_color: fd.get('spine_color'),
          page_color: fd.get('page_color'),
          accent_color: fd.get('accent_color'),
          spine_text: fd.get('spine_text'),
          description: fd.get('description'),
          is_published: e.target.is_published.checked,
          is_featured: e.target.is_featured.checked,
        };
        try {
          await apiRequest(isEdit ? `/api/admin/editions/${ed.id}` : '/api/admin/editions', {
            method: isEdit ? 'PUT' : 'POST',
            body,
          });
          showToast(isEdit ? 'Издание обновлено' : 'Издание добавлено в PostgreSQL', 'success');
          close();
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openCategoryModal(cat = null) {
  const isEdit = Boolean(cat);
  const v = cat || { name: '', slug: '', description: '', sort_order: categories.length + 1 };
  openModal(
    isEdit ? `Категория: ${v.name}` : 'Новая категория',
    `
      <form id="modal-cat-form" style="display:flex;flex-direction:column;gap:14px;">
        <div><label class="folio-label">Название *</label><input name="name" class="folio-input" required minlength="2" value="${escapeHtml(v.name)}" /></div>
        ${!isEdit ? `<div><label class="folio-label">Slug (необязательно)</label><input name="slug" class="folio-input" placeholder="автогенерация" value="${escapeHtml(v.slug)}" /></div>` : ''}
        <div><label class="folio-label">Порядок сортировки</label><input name="sort_order" type="number" class="folio-input" value="${v.sort_order}" /></div>
        <div><label class="folio-label">Описание</label><textarea name="description" class="folio-textarea">${escapeHtml(v.description)}</textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" data-close-modal="1" class="folio-btn folio-btn-outline">Отмена</button>
          <button type="submit" class="folio-btn folio-btn-primary">${isEdit ? 'Сохранить' : 'Создать'}</button>
        </div>
      </form>
    `,
    (backdrop, close) => {
      backdrop.querySelector('#modal-cat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await apiRequest(isEdit ? `/api/admin/categories/${cat.id}` : '/api/admin/categories', {
            method: isEdit ? 'PUT' : 'POST',
            body: {
              name: fd.get('name'),
              slug: fd.get('slug') || undefined,
              sort_order: Number(fd.get('sort_order') || 0),
              description: fd.get('description'),
            },
          });
          showToast(isEdit ? 'Категория обновлена' : 'Категория создана', 'success');
          close();
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openUserModal(usr = null) {
  const isEdit = Boolean(usr);
  const v = usr || { email: '', full_name: '', student_group: '', role_code: 'user', is_active: true };
  openModal(
    isEdit ? `Пользователь: ${v.email}` : 'Новый пользователь',
    `
      <form id="modal-usr-form" style="display:flex;flex-direction:column;gap:14px;">
        ${!isEdit ? `<div><label class="folio-label">Email *</label><input name="email" type="email" class="folio-input" required value="${escapeHtml(v.email)}" /></div>` : ''}
        <div><label class="folio-label">Имя и фамилия *</label><input name="full_name" class="folio-input" required value="${escapeHtml(v.full_name)}" /></div>
        <div><label class="folio-label">Группа / должность</label><input name="student_group" class="folio-input" value="${escapeHtml(v.student_group || '')}" /></div>
        <div><label class="folio-label">Роль доступа *</label>
          <select name="role_code" class="folio-select">
            ${roles.map((r) => `<option value="${r.code}" ${v.role_code === r.code ? 'selected' : ''}>${escapeHtml(r.name)} (${r.code})</option>`).join('')}
          </select>
        </div>
        <div><label class="folio-label">${isEdit ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль (от 6 символов) *'}</label>
          <input name="password" type="password" class="folio-input" ${isEdit ? '' : 'required minlength="6"'} />
        </div>
        <label style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer;">
          <input type="checkbox" name="is_active" ${v.is_active ? 'checked' : ''} /> Учётная запись активна
        </label>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" data-close-modal="1" class="folio-btn folio-btn-outline">Отмена</button>
          <button type="submit" class="folio-btn folio-btn-primary">${isEdit ? 'Сохранить' : 'Создать'}</button>
        </div>
      </form>
    `,
    (backdrop, close) => {
      backdrop.querySelector('#modal-usr-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = {
          full_name: fd.get('full_name'),
          student_group: fd.get('student_group'),
          role_code: fd.get('role_code'),
          is_active: e.target.is_active.checked,
        };
        if (!isEdit) body.email = fd.get('email');
        if (fd.get('password')) body.password = fd.get('password');
        try {
          await apiRequest(isEdit ? `/api/admin/users/${usr.id}` : '/api/admin/users', {
            method: isEdit ? 'PUT' : 'POST',
            body,
          });
          showToast(isEdit ? 'Пользователь обновлён' : 'Пользователь создан', 'success');
          close();
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function renderDashboard() {
  const s = statsData?.stats || {};
  const db = statsData?.database || {};
  let panelHtml = '';

  if (activeTab === 'editions') {
    const filtered = editionSearch
      ? editions.filter((e) => `${e.title} ${e.subtitle} ${e.category_name}`.toLowerCase().includes(editionSearch.toLowerCase()))
      : editions;
    panelHtml = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;margin-bottom:14px;">
        <input id="adm-ed-search" class="folio-input" style="max-width:340px;" placeholder="Поиск изданий…" value="${escapeHtml(editionSearch)}" />
        <button type="button" id="adm-ed-add" class="folio-btn folio-btn-primary">+ Добавить издание</button>
      </div>
      <div class="folio-table-wrap">
        <table class="folio-table">
          <thead><tr><th>ID</th><th>Издание</th><th>Категория</th><th>Формат</th><th>Статус</th><th>Просм.</th><th>Действия</th></tr></thead>
          <tbody>
            ${filtered
              .map(
                (e) => `
              <tr>
                <td class="folio-mono">${e.id}</td>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${escapeHtml(e.image_url)}" alt="" style="width:36px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--folio-border);" />
                    <div>
                      <a href="/edition.html?slug=${encodeURIComponent(e.slug)}" style="font-weight:700;color:var(--folio-ink);">${escapeHtml(e.title)}</a>
                      <div style="font-size:12px;color:var(--folio-muted);">${escapeHtml(e.issue || e.subtitle.slice(0, 42))}</div>
                    </div>
                  </div>
                </td>
                <td>${escapeHtml(e.category_name)}</td>
                <td>${escapeHtml(FORMAT_LABELS[e.format] || e.format)}</td>
                <td>${e.is_published ? '<span class="folio-role-badge folio-role-user">Опубл.</span>' : '<span class="folio-role-badge folio-role-guest">Черновик</span>'}</td>
                <td class="folio-mono">${e.views_count}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" data-edit-ed="${e.id}" class="folio-btn folio-btn-outline folio-btn-sm">Изменить</button>
                    <button type="button" data-del-ed="${e.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>
                  </div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'categories') {
    panelHtml = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:14px;">
        <button type="button" id="adm-cat-add" class="folio-btn folio-btn-primary">+ Добавить категорию</button>
      </div>
      <div class="folio-table-wrap">
        <table class="folio-table">
          <thead><tr><th>ID</th><th>Порядок</th><th>Название</th><th>Slug</th><th>Изданий</th><th>Действия</th></tr></thead>
          <tbody>
            ${categories
              .map(
                (c) => `
              <tr>
                <td class="folio-mono">${c.id}</td>
                <td class="folio-mono">${c.sort_order}</td>
                <td><strong>${escapeHtml(c.name)}</strong><div style="font-size:12px;color:var(--folio-muted);">${escapeHtml(c.description)}</div></td>
                <td class="folio-mono">${escapeHtml(c.slug)}</td>
                <td class="folio-mono">${c.editions_count}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" data-edit-cat="${c.id}" class="folio-btn folio-btn-outline folio-btn-sm">Изменить</button>
                    <button type="button" data-del-cat="${c.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>
                  </div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'users') {
    panelHtml = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:14px;">
        <button type="button" id="adm-usr-add" class="folio-btn folio-btn-primary">+ Добавить пользователя</button>
      </div>
      <div class="folio-table-wrap">
        <table class="folio-table">
          <thead><tr><th>ID</th><th>Пользователь</th><th>Группа</th><th>Роль</th><th>Статус</th><th>Активность</th><th>Действия</th></tr></thead>
          <tbody>
            ${users
              .map(
                (u) => `
              <tr>
                <td class="folio-mono">${u.id}</td>
                <td><strong>${escapeHtml(u.full_name)}</strong><div style="font-size:12px;color:var(--folio-muted);">${escapeHtml(u.email)}</div></td>
                <td>${escapeHtml(u.student_group || '—')}</td>
                <td><span class="folio-role-badge folio-role-${escapeHtml(u.role_code)}">${escapeHtml(u.role_name)}</span></td>
                <td>${u.is_active ? 'Активен' : '<span style="color:var(--folio-danger);font-weight:600;">Заблокирован</span>'}</td>
                <td class="folio-mono" style="font-size:12px;">${u.favorites_count} избр. / ${u.reviews_count} отз. / ${u.projects_count} сц.</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" data-edit-usr="${u.id}" class="folio-btn folio-btn-outline folio-btn-sm">Изменить</button>
                    ${u.id !== session.user.id ? `<button type="button" data-del-usr="${u.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>` : ''}
                  </div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'reviews') {
    panelHtml = `
      <div class="folio-table-wrap">
        <table class="folio-table">
          <thead><tr><th>ID</th><th>Издание</th><th>Автор</th><th>Оценка</th><th>Комментарий</th><th>Статус</th><th>Действия</th></tr></thead>
          <tbody>
            ${reviews
              .map(
                (r) => `
              <tr>
                <td class="folio-mono">${r.id}</td>
                <td><a href="/edition.html?slug=${encodeURIComponent(r.edition_slug)}" style="font-weight:600;color:var(--folio-green);">${escapeHtml(r.edition_title)}</a></td>
                <td>${escapeHtml(r.author_name)}<div style="font-size:11.5px;color:var(--folio-muted);">${escapeHtml(r.author_email)}</div></td>
                <td class="folio-stars">${renderStars(r.rating)}</td>
                <td style="max-width:300px;font-size:13px;">${escapeHtml(r.comment)}</td>
                <td>${r.status === 'published' ? '<span class="folio-role-badge folio-role-user">Видим</span>' : '<span class="folio-role-badge folio-role-guest">Скрыт</span>'}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" data-toggle-rev="${r.id}" data-cur-status="${r.status}" class="folio-btn folio-btn-outline folio-btn-sm">${r.status === 'published' ? 'Скрыть' : 'Показать'}</button>
                    <button type="button" data-del-rev="${r.id}" class="folio-btn folio-btn-danger folio-btn-sm">Удалить</button>
                  </div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } else {
    panelHtml = `
      <div class="folio-table-wrap">
        <table class="folio-table">
          <thead><tr><th>Дата и время</th><th>Пользователь</th><th>Действие</th><th>Сущность</th><th>Детали</th></tr></thead>
          <tbody>
            ${logs
              .map(
                (l) => `
              <tr>
                <td class="folio-mono" style="font-size:12px;">${formatRuDateTime(l.created_at)}</td>
                <td>${escapeHtml(l.user_name || l.user_email || 'система')}</td>
                <td><span class="folio-role-badge folio-role-guest folio-mono">${escapeHtml(l.action)}</span></td>
                <td class="folio-mono">${escapeHtml(l.entity_type)} #${escapeHtml(l.entity_id || '—')}</td>
                <td class="folio-mono" style="font-size:11.5px;color:var(--folio-muted);max-width:300px;word-break:break-word;">${escapeHtml(JSON.stringify(l.details || {}))}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  rootEl.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:24px;">
      <div>
        <span class="folio-role-badge folio-role-admin">Админ-панель · Полный CRUD</span>
        <h1 class="folio-title" style="margin-top:10px;">Управление <span class="folio-title-serif">Фолио</span></h1>
        <p class="folio-subtitle" style="margin-top:6px;">
          СУБД: <strong>${escapeHtml(db.engine || 'PostgreSQL')}</strong> · База: <code class="folio-mono">${escapeHtml(db.name || '—')}</code> · Таблиц со связями: <strong>${db.tables_count || 9}</strong> · Чистый SQL без ORM и SQLite.
        </p>
      </div>
      <button type="button" id="adm-refresh" class="folio-btn folio-btn-outline folio-btn-sm">↻ Обновить данные</button>
    </div>

    <div class="folio-kpi-grid" style="margin-bottom:24px;">
      <div class="folio-kpi"><div class="folio-kpi-val">${s.editions_total ?? 0}</div><div class="folio-kpi-label">Изданий (опубл. ${s.editions_published ?? 0})</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val">${s.categories_total ?? 0}</div><div class="folio-kpi-label">Категорий</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val">${s.users_total ?? 0}</div><div class="folio-kpi-label">Пользователей</div></div>
      <div class="folio-kpi"><div class="folio-kpi-val">${s.total_views ?? 0}</div><div class="folio-kpi-label">Всего просмотров</div></div>
    </div>

    <div class="folio-tabs" style="margin-bottom:20px;">
      <button type="button" data-adm-tab="editions" class="folio-tab ${activeTab === 'editions' ? 'is-active' : ''}">Издания (${editions.length})</button>
      <button type="button" data-adm-tab="categories" class="folio-tab ${activeTab === 'categories' ? 'is-active' : ''}">Категории (${categories.length})</button>
      <button type="button" data-adm-tab="users" class="folio-tab ${activeTab === 'users' ? 'is-active' : ''}">Пользователи (${users.length})</button>
      <button type="button" data-adm-tab="reviews" class="folio-tab ${activeTab === 'reviews' ? 'is-active' : ''}">Отзывы (${reviews.length})</button>
      <button type="button" data-adm-tab="audit" class="folio-tab ${activeTab === 'audit' ? 'is-active' : ''}">Журнал аудита (${logs.length})</button>
    </div>

    ${panelHtml}
  `;

  document.getElementById('adm-refresh').addEventListener('click', refreshAll);
  rootEl.querySelectorAll('[data-adm-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      activeTab = b.dataset.admTab;
      window.location.hash = activeTab;
      renderDashboard();
    });
  });

  // События вкладок
  const edSearch = document.getElementById('adm-ed-search');
  if (edSearch) {
    edSearch.addEventListener('input', (e) => {
      editionSearch = e.target.value;
      renderDashboard();
      const restored = document.getElementById('adm-ed-search');
      if (restored) { restored.focus(); restored.setSelectionRange(editionSearch.length, editionSearch.length); }
    });
  }
  const addEd = document.getElementById('adm-ed-add');
  if (addEd) addEd.addEventListener('click', () => openEditionModal(null));
  rootEl.querySelectorAll('[data-edit-ed]').forEach((b) => {
    b.addEventListener('click', () => {
      const ed = editions.find((x) => x.id === Number(b.dataset.editEd));
      if (ed) openEditionModal(ed);
    });
  });
  rootEl.querySelectorAll('[data-del-ed]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить издание и связанные избранное/отзывы из PostgreSQL?')) return;
      try {
        await apiRequest(`/api/admin/editions/${b.dataset.delEd}`, { method: 'DELETE' });
        showToast('Издание удалено', 'success');
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  const addCat = document.getElementById('adm-cat-add');
  if (addCat) addCat.addEventListener('click', () => openCategoryModal(null));
  rootEl.querySelectorAll('[data-edit-cat]').forEach((b) => {
    b.addEventListener('click', () => {
      const cat = categories.find((x) => x.id === Number(b.dataset.editCat));
      if (cat) openCategoryModal(cat);
    });
  });
  rootEl.querySelectorAll('[data-del-cat]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить категорию?')) return;
      try {
        await apiRequest(`/api/admin/categories/${b.dataset.delCat}`, { method: 'DELETE' });
        showToast('Категория удалена', 'success');
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  const addUsr = document.getElementById('adm-usr-add');
  if (addUsr) addUsr.addEventListener('click', () => openUserModal(null));
  rootEl.querySelectorAll('[data-edit-usr]').forEach((b) => {
    b.addEventListener('click', () => {
      const usr = users.find((x) => x.id === Number(b.dataset.editUsr));
      if (usr) openUserModal(usr);
    });
  });
  rootEl.querySelectorAll('[data-del-usr]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить пользователя из базы данных?')) return;
      try {
        await apiRequest(`/api/admin/users/${b.dataset.delUsr}`, { method: 'DELETE' });
        showToast('Пользователь удалён', 'success');
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  rootEl.querySelectorAll('[data-toggle-rev]').forEach((b) => {
    b.addEventListener('click', async () => {
      const next = b.dataset.curStatus === 'published' ? 'hidden' : 'published';
      try {
        await apiRequest(`/api/admin/reviews/${b.dataset.toggleRev}`, { method: 'PUT', body: { status: next } });
        showToast(next === 'published' ? 'Отзыв опубликован' : 'Отзыв скрыт', 'success');
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
  rootEl.querySelectorAll('[data-del-rev]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Удалить отзыв?')) return;
      try {
        await apiRequest(`/api/admin/reviews/${b.dataset.delRev}`, { method: 'DELETE' });
        showToast('Отзыв удалён', 'success');
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function refreshAll() {
  const [st, ed, cat, usr, rl, rev, lg] = await Promise.all([
    apiRequest('/api/admin/stats'),
    apiRequest('/api/admin/editions'),
    apiRequest('/api/admin/categories'),
    apiRequest('/api/admin/users'),
    apiRequest('/api/admin/roles'),
    apiRequest('/api/admin/reviews'),
    apiRequest('/api/admin/audit-logs'),
  ]);
  statsData = st;
  editions = ed.editions || [];
  categories = cat.categories || [];
  users = usr.users || [];
  roles = rl.roles || [];
  reviews = rev.reviews || [];
  logs = lg.logs || [];
  renderDashboard();
}

async function init() {
  session = await mountPageShell({ active: 'admin' });
  if (!session.dbConnected) {
    rootEl.innerHTML = renderDbNoticeHtml(session.dbError);
    return;
  }
  if (!session.user || session.user.role !== 'admin') {
    renderAccessDenied();
    return;
  }
  try {
    await refreshAll();
  } catch (err) {
    rootEl.innerHTML = renderDbNoticeHtml(err.message);
  }
}

init();
