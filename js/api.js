export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  let body;

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const res = await fetch(path, {
    method,
    headers,
    body,
    credentials: 'same-origin',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error((data && data.error) || (data && data.message) || `Ошибка HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function fetchSession() {
  try {
    return await apiRequest('/api/auth/me');
  } catch (err) {
    return {
      authenticated: false,
      role: 'guest',
      user: null,
      dbConnected: false,
      dbError: err.message,
    };
  }
}

export const FORMAT_LABELS = {
  hardcover: 'Книга (твёрдый переплёт)',
  magazine: 'Глянцевый журнал',
  monograph: 'Арт-монография',
  pocket: 'Карманное издание',
  spread: 'Раскрытый разворот',
};

export function renderStars(rating) {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

export function formatRuDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatRuDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

let activeToastTimer = 0;
export function showToast(message, variant = 'default') {
  let el = document.getElementById('folio-global-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'folio-global-toast';
    el.className = 'folio-toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `folio-toast ${variant === 'error' ? 'is-error' : variant === 'success' ? 'is-success' : ''}`;
  el.style.opacity = '1';
  el.style.transform = 'translateY(0)';
  window.clearTimeout(activeToastTimer);
  activeToastTimer = window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(10px)';
  }, 3400);
}
