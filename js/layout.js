import { folioLogoMarkHtml } from './brandMark.js';
import { apiRequest, escapeHtml, fetchSession, showToast } from './api.js';

const ROLE_META = {
  guest: { label: 'Гость', cls: 'folio-role-guest' },
  user: { label: 'Пользователь', cls: 'folio-role-user' },
  admin: { label: 'Администратор', cls: 'folio-role-admin' },
};

export function renderHeaderHtml({ active = 'home', session = { role: 'guest', user: null } } = {}) {
  const role = session?.user?.role || session?.role || 'guest';
  const roleInfo = ROLE_META[role] || ROLE_META.guest;

  const navItems = [
    { id: 'home', href: '/', label: 'Главная' },
    { id: 'catalog', href: '/catalog.html', label: 'Каталог' },
    { id: 'studio', href: '/studio.html?preset=flip', label: '3D-Студия' },
    ...(role !== 'guest' ? [{ id: 'profile', href: '/profile.html', label: 'Кабинет' }] : []),
    ...(role === 'admin' ? [{ id: 'admin', href: '/admin.html', label: 'Админ-панель' }] : []),
  ];

  const linksHtml = navItems
    .map(
      (item) =>
        `<a href="${item.href}" class="folio-nav-link ${active === item.id ? 'is-active' : ''}">${item.label}</a>`
    )
    .join('');

  const rightHtml = session?.user
    ? `
      <span class="folio-role-badge ${roleInfo.cls}" title="Текущая роль доступа">${roleInfo.label}</span>
      <a href="/profile.html" class="folio-btn folio-btn-outline folio-btn-sm hidden sm:inline-flex">${escapeHtml(session.user.full_name.split(' ')[0])}</a>
      <button type="button" data-folio-logout="1" class="folio-btn folio-btn-dark folio-btn-sm">Выйти</button>
    `
    : `
      <span class="folio-role-badge folio-role-guest hidden sm:inline-flex">Гость</span>
      <a href="/auth.html" class="folio-btn folio-btn-primary folio-btn-sm">Войти</a>
    `;

  const mobileLinks = navItems
    .map(
      (item) =>
        `<a href="${item.href}" class="folio-nav-link ${active === item.id ? 'is-active' : ''}" style="display:block">${item.label}</a>`
    )
    .join('');

  return `
    <div class="folio-nav-wrap">
      <header class="folio-nav">
        <a href="/" class="folio-brand">
          ${folioLogoMarkHtml('w-6 h-6')}
          <span>фолио</span>
          <span class="folio-brand-tag">ОАК</span>
        </a>

        <nav class="folio-nav-links" aria-label="Основная навигация">
          ${linksHtml}
        </nav>

        <div class="folio-nav-actions">
          ${rightHtml}
          <button type="button" class="folio-mobile-menu-btn" data-folio-menu-toggle="1" aria-label="Меню">☰</button>
        </div>
      </header>
      <div class="folio-mobile-drawer" id="folio-mobile-drawer" hidden>
        ${mobileLinks}
        ${session?.user
          ? `<button type="button" data-folio-logout="1" class="folio-btn folio-btn-danger folio-btn-sm" style="margin-top:6px">Выйти (${escapeHtml(session.user.email)})</button>`
          : `<a href="/auth.html" class="folio-btn folio-btn-primary folio-btn-sm" style="margin-top:6px">Войти / Регистрация</a>`}
      </div>
    </div>
  `;
}

export function renderFooterHtml() {
  return `
    <footer class="folio-footer">
      <div class="folio-footer-inner">
        <div style="display:flex;align-items:center;gap:12px;">
          ${folioLogoMarkHtml('w-6 h-6')}
          <div>
            <div style="font-weight:700;font-size:15px;">Фолио · 3D-библиотека</div>
            <div style="font-size:12.5px;color:var(--folio-muted);">PostgreSQL · чистый SQL (без ORM и SQLite) · 3 роли доступа</div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:var(--folio-muted);">
          <a href="/" style="color:inherit">Главная</a>
          <a href="/catalog.html" style="color:inherit">Каталог</a>
          <a href="/studio.html?preset=flip" style="color:inherit">3D-Студия</a>
          <a href="/profile.html" style="color:inherit">Кабинет</a>
          <a href="/auth.html" style="color:inherit">Вход</a>
          <a href="/admin.html" style="color:inherit">Админ-панель</a>
        </div>
      </div>
    </footer>
  `;
}

export function renderDbNoticeHtml(message) {
  return `
    <div class="folio-alert folio-alert-warn" style="margin-bottom:20px;">
      <strong>База данных PostgreSQL пока не подключена.</strong><br/>
      ${escapeHtml(message || 'Укажите пароль DB_PASSWORD в файле .env и выполните команду npm run db:init, затем перезапустите npm start.')}
    </div>
  `;
}

export function bindHeaderEvents(container) {
  const toggleBtn = container.querySelector('[data-folio-menu-toggle]');
  const drawer = container.querySelector('#folio-mobile-drawer');
  if (toggleBtn && drawer) {
    toggleBtn.addEventListener('click', () => {
      drawer.hidden = !drawer.hidden;
    });
  }

  container.querySelectorAll('[data-folio-logout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
        showToast('Вы вышли из учётной записи', 'success');
        window.setTimeout(() => {
          window.location.href = '/';
        }, 300);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

export async function mountPageShell({ active = 'home', headerTargetId = 'folio-header', footerTargetId = 'folio-footer' } = {}) {
  const session = await fetchSession();
  const headerEl = document.getElementById(headerTargetId);
  const footerEl = document.getElementById(footerTargetId);
  if (headerEl) {
    headerEl.innerHTML = renderHeaderHtml({ active, session });
    bindHeaderEvents(headerEl);
  }
  if (footerEl) {
    footerEl.innerHTML = renderFooterHtml();
  }
  return session;
}
