import { apiRequest, escapeHtml, showToast } from '../api.js';
import { mountPageShell, renderDbNoticeHtml } from '../layout.js';

const rootEl = document.getElementById('auth-root');
let session = null;
let mode = new URLSearchParams(window.location.search).get('mode') === 'register' ? 'register' : 'login';

function render() {
  rootEl.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:28px;align-items:start;">
      <section class="folio-card" style="padding:28px;">
        <span class="folio-eyebrow">Авторизация · PostgreSQL сессии</span>
        <h1 class="folio-title" style="font-size:34px;margin-top:14px;">
          ${mode === 'login' ? 'Вход в систему' : 'Регистрация'}
        </h1>
        <p class="folio-subtitle" style="margin-top:8px;font-size:14.5px;">
          Пароли хранятся в PostgreSQL в виде солёного <code class="folio-mono">scrypt</code>-хеша, сессии защищены <code class="folio-mono">HttpOnly</code>-cookie.
        </p>

        <div id="auth-db-notice" style="margin-top:16px;">${!session.dbConnected ? renderDbNoticeHtml(session.dbError) : ''}</div>

        <div class="folio-tabs" style="margin:20px 0;">
          <button type="button" data-mode="login" class="folio-tab ${mode === 'login' ? 'is-active' : ''}" style="flex:1">Вход</button>
          <button type="button" data-mode="register" class="folio-tab ${mode === 'register' ? 'is-active' : ''}" style="flex:1">Регистрация</button>
        </div>

        <div id="auth-error"></div>

        ${mode === 'login'
          ? `
            <form id="auth-form" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <label class="folio-label" for="auth-email">Email</label>
                <input id="auth-email" class="folio-input" type="email" required placeholder="student@folio-oak.ru" autocomplete="email" />
              </div>
              <div>
                <label class="folio-label" for="auth-password">Пароль</label>
                <input id="auth-password" class="folio-input" type="password" required placeholder="••••••••" autocomplete="current-password" />
              </div>
              <button type="submit" class="folio-btn folio-btn-primary" style="margin-top:6px;">Войти</button>
            </form>
          `
          : `
            <form id="auth-form" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <label class="folio-label" for="auth-name">Имя и фамилия</label>
                <input id="auth-name" class="folio-input" type="text" required minlength="2" placeholder="Иванов Алексей" />
              </div>
              <div>
                <label class="folio-label" for="auth-group">Учебная группа (необязательно)</label>
                <input id="auth-group" class="folio-input" type="text" placeholder="3ВБ2" />
              </div>
              <div>
                <label class="folio-label" for="auth-email">Email</label>
                <input id="auth-email" class="folio-input" type="email" required placeholder="user@example.ru" autocomplete="email" />
              </div>
              <div>
                <label class="folio-label" for="auth-password">Пароль (от 6 символов)</label>
                <input id="auth-password" class="folio-input" type="password" required minlength="6" placeholder="Минимум 6 символов" autocomplete="new-password" />
              </div>
              <button type="submit" class="folio-btn folio-btn-primary" style="margin-top:6px;">Создать аккаунт</button>
            </form>
          `}

        ${session.user
          ? `<div class="folio-alert folio-alert-info" style="margin-top:18px;">
               Вы уже вошли как <strong>${escapeHtml(session.user.full_name)}</strong> (${escapeHtml(session.user.role)}).
               <a href="${session.user.role === 'admin' ? '/admin.html' : '/profile.html'}" style="font-weight:700;text-decoration:underline;margin-left:6px;">Перейти →</a>
             </div>`
          : ''}
      </section>

      <aside style="display:flex;flex-direction:column;gap:18px;">
        <div class="folio-card-flat" style="padding:24px;">
          <h2 style="font-size:19px;font-weight:700;margin-bottom:14px;">Матрица прав доступа (3 роли)</h2>
          <div class="folio-table-wrap">
            <table class="folio-table" style="font-size:13px;">
              <thead>
                <tr><th>Функция</th><th>Гость</th><th>Пользователь</th><th>Админ</th></tr>
              </thead>
              <tbody>
                <tr><td>Просмотр главной, каталога и 3D-превью</td><td>✓</td><td>✓</td><td>✓</td></tr>
                <tr><td>Просмотр карточек изданий и отзывов</td><td>✓</td><td>✓</td><td>✓</td></tr>
                <tr><td>Избранные издания</td><td>—</td><td>✓</td><td>✓</td></tr>
                <tr><td>Добавление / удаление своих отзывов</td><td>—</td><td>✓</td><td>✓</td></tr>
                <tr><td>Сохранение 3D-сцен в PostgreSQL</td><td>—</td><td>✓</td><td>✓</td></tr>
                <tr><td>CRUD изданий и категорий</td><td>—</td><td>—</td><td>✓</td></tr>
                <tr><td>Управление ролями и пользователями</td><td>—</td><td>—</td><td>✓</td></tr>
                <tr><td>Модерация отзывов и журнал аудита</td><td>—</td><td>—</td><td>✓</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="folio-card-flat" style="padding:22px;">
          <h3 style="font-size:15.5px;font-weight:700;margin-bottom:10px;">Учётные записи после <code class="folio-mono">npm run db:init</code></h3>
          <div style="font-size:13.5px;line-height:1.7;color:var(--folio-muted);">
            <div><span class="folio-role-badge folio-role-admin">Администратор</span> <code class="folio-mono">admin@folio-oak.ru</code> / <code class="folio-mono">AdminFolio2026!</code></div>
            <div style="margin-top:6px;"><span class="folio-role-badge folio-role-user">Пользователь</span> <code class="folio-mono">student@folio-oak.ru</code> / <code class="folio-mono">StudentFolio2026!</code></div>
            <p style="font-size:12px;margin-top:10px;">Значения можно изменить в файле <code class="folio-mono">.env</code> перед запуском <code class="folio-mono">npm run db:init</code>.</p>
          </div>
        </div>
      </aside>
    </div>
  `;

  rootEl.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      render();
    });
  });

  document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('auth-error');
    errEl.innerHTML = '';

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;

    try {
      const payload = mode === 'login'
        ? { email, password }
        : {
            email,
            password,
            full_name: document.getElementById('auth-name').value.trim(),
            student_group: document.getElementById('auth-group').value.trim(),
          };
      const res = await apiRequest(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        body: payload,
      });
      showToast(`Добро пожаловать, ${res.user.full_name}!`, 'success');
      window.setTimeout(() => {
        window.location.href = res.user.role === 'admin' ? '/admin.html' : '/profile.html';
      }, 350);
    } catch (err) {
      errEl.innerHTML = `<div class="folio-alert folio-alert-error" style="margin-bottom:14px;">${escapeHtml(err.message)}</div>`;
    }
  });
}

async function init() {
  session = await mountPageShell({ active: 'home' });
  render();
}

init();
