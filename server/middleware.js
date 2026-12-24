import { config } from './config.js';
import { query } from './db.js';
import { hashToken, parseCookies } from './security.js';

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
}

export function sameOriginGuard(req, res, next) {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) return next();

  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const reqHost = req.headers.host;
    const originHost = new URL(origin).host;
    if (originHost !== reqHost) {
      return res.status(403).json({ error: 'Запрос отклонён: несоответствие источника (CSRF-защита).' });
    }
  } catch {
    return res.status(403).json({ error: 'Некорректный заголовок Origin.' });
  }
  return next();
}

export async function attachSessionUser(req, res, next) {
  req.user = null;
  req.role = 'guest';
  req.sessionId = null;

  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[config.sessionCookieName];
  if (!rawToken) return next();

  try {
    const tokenHash = hashToken(rawToken);
    const result = await query(
      `SELECT
         s.id AS session_id,
         s.expires_at,
         u.id,
         u.email,
         u.full_name,
         u.student_group,
         u.is_active,
         u.created_at,
         r.code AS role_code,
         r.name AS role_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    if (result.rowCount > 0 && result.rows[0].is_active) {
      const row = result.rows[0];
      req.sessionId = row.session_id;
      req.role = row.role_code;
      req.user = {
        id: Number(row.id),
        email: row.email,
        full_name: row.full_name,
        student_group: row.student_group,
        role: row.role_code,
        role_name: row.role_name,
        is_active: row.is_active,
        created_at: row.created_at,
      };
    }
  } catch (err) {
    // Не роняем публичные страницы, если БД ещё не настроена
    req.dbError = err;
  }
  return next();
}

export function requireAuth(req, res, next) {
  if (req.dbError) return next(req.dbError);
  if (!req.user) {
    return res.status(401).json({ error: 'Требуется авторизация. Войдите в систему, чтобы выполнить это действие.' });
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (req.dbError) return next(req.dbError);
    if (!req.user) {
      return res.status(401).json({ error: 'Требуется авторизация.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Недостаточно прав доступа. Требуется роль: ${allowedRoles.join(', ')}.`,
      });
    }
    return next();
  };
}

export async function logAudit(userId, action, entityType, entityId = '', details = {}) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [userId ?? null, String(action).slice(0, 64), String(entityType).slice(0, 64), String(entityId ?? '').slice(0, 80), JSON.stringify(details)]
    );
  } catch (err) {
    console.warn('[audit_logs write failed]:', err.message);
  }
}
