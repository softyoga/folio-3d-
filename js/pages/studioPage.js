import { ASPECT_RATIOS, MOTION_PRESETS } from '../editions.js';
import { mountStudioPage } from '../studio.js';
import { apiRequest, fetchSession, showToast } from '../api.js';

const VALID_PRESET_IDS = new Set(MOTION_PRESETS.map((p) => p.id));
const VALID_ASPECT_IDS = new Set(ASPECT_RATIOS.map((a) => a.id));

const params = new URLSearchParams(window.location.search);
const rawPreset = params.get('preset');
const initialPreset = rawPreset && VALID_PRESET_IDS.has(rawPreset) ? rawPreset : 'flip';
const initialEditionId = params.get('edition') || undefined;
const rawAspect = params.get('aspect');
const initialAspectRatio = rawAspect && VALID_ASPECT_IDS.has(rawAspect) ? rawAspect : undefined;

const rootEl = document.getElementById('root');

mountStudioPage(rootEl, {
  initialPreset,
  initialEditionId,
  initialAspectRatio,
  onBackHome: () => {
    window.location.href = '/catalog.html';
  },
});

// Добавляем аккуратную плавающую кнопку синхронизации текущей 3D-сцены в PostgreSQL для авторизованных пользователей
async function mountDbSyncBadge() {
  const session = await fetchSession();
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:80;display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:9999px;background:rgba(252,250,245,0.95);border:1px solid rgba(24,28,23,0.12);box-shadow:0 4px 18px rgba(0,0,0,0.08);font-size:12px;backdrop-filter:blur(8px);';

  if (session?.user) {
    badge.innerHTML = `
      <span style="font-weight:600;color:#1F5E3B;">● ${session.user.role === 'admin' ? 'Админ' : 'Пользователь'}</span>
      <button type="button" id="studio-save-db" style="padding:4px 10px;border-radius:9999px;background:#1F5E3B;color:#fff;font-weight:600;cursor:pointer;">Сохранить сцену в БД</button>
      <a href="/profile.html" style="color:#181C17;font-weight:500;">Кабинет</a>
    `;
    document.body.appendChild(badge);
    document.getElementById('studio-save-db').addEventListener('click', async () => {
      const name = window.prompt('Название сцены для сохранения в PostgreSQL:', `3D-сцена (${initialPreset})`);
      if (!name) return;
      try {
        await apiRequest('/api/projects', {
          method: 'POST',
          body: {
            name,
            preset: initialPreset,
            aspect_ratio: initialAspectRatio || '4:3',
            edition_slug: initialEditionId || null,
            config_json: { preset: initialPreset, editionSlug: initialEditionId || null, savedFrom: 'studio' },
          },
        });
        showToast('3D-сцена сохранена в PostgreSQL!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  } else {
    badge.innerHTML = `
      <span style="color:#5C615A;">Режим гостя</span>
      <a href="/auth.html" style="padding:4px 10px;border-radius:9999px;background:#181C17;color:#fff;font-weight:600;">Войти</a>
      <a href="/catalog.html" style="color:#181C17;font-weight:500;">Каталог</a>
    `;
    document.body.appendChild(badge);
  }
}

mountDbSyncBadge();
