import { Router } from 'express';
import { config } from '../config.js';
import { query } from '../db.js';
import { logAudit, requireAuth } from '../middleware.js';
import {
  buildCookieString,
  createSessionToken,
  hashPassword,
  hashToken,
  parseCookies,
  verifyPassword,
} from '../security.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function issueSession(res, req, userId) {
  const rawToken = createSessionToken();
  const tokenHash = hashToken(rawToken);
  const ttlSec = config.sessionTtlDays * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + ttlSec * 1000);
  const ip = String(req.ip || req.socket?.remoteAddress || '').slice(0, 64);
  const ua = String(req.headers['user-agent'] || '').slice(0, 320);

  await query(
    `INSERT INTO sessions (token_hash, user_id, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [tokenHash, userId, ip, ua, expiresAt]
  );

  res.setHeader(
    'Set-Cookie',
    buildCookieString(config.sessionCookieName, rawToken, {
      maxAgeSec: ttlSec,
      httpOnly: true,
      sameSite: 'Lax',
      secure: config.isProd,
      path: '/',
    })
  );
}

router.get('/me', async (req, res) => {
  if (req.dbError) {
    return res.json({
      authenticated: false,
      role: 'guest',
      user: null,
      dbConnected: false,
      dbError: 'Нет подключения к PostgreSQL. Проверьте DB_PASSWORD в файле .env и запустите npm run db:init.',
    });
  }
  if (!req.user) {
    try {
      await query('SELECT 1');
    } catch (err) {
      const msg = String(err.message || '');
      const isSaslEmpty = msg.includes('client password must be a string') || msg.includes('SASL');
      const hint =
        isSaslEmpty || err.code === '28P01'
          ? 'В файле .env не указан или неверный пароль PostgreSQL (DB_PASSWORD). Впишите пароль пользователя postgres и выполните npm run db:init.'
          : err.code === '3D000' || err.code === '42P01'
            ? 'База данных или таблицы ещё не созданы. Выполните команду npm run db:init.'
            : 'Нет подключения к PostgreSQL. Проверьте службу postgresql-x64-18 и файл .env.';
      return res.json({
        authenticated: false,
        role: 'guest',
        user: null,
        dbConnected: false,
        dbError: hint,
      });
    }
  }
  return res.json({
    authenticated: Boolean(req.user),
    role: req.user ? req.user.role : 'guest',
    user: req.user,
    dbConnected: true,
  });
});

router.post('/register', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const fullName = String(req.body?.full_name || '').trim();
  const studentGroup = String(req.body?.student_group || '').trim().slice(0, 64);

  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Введите корректный адрес электронной почты.' });
  }
  if (fullName.length < 2 || fullName.length > 160) {
    return res.status(400).json({ error: 'Укажите имя и фамилию (от 2 до 160 символов).' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов.' });
  }

  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rowCount > 0) {
    return res.status(409).json({ error: 'Пользователь с таким email уже зарегистрирован.' });
  }

  const roleRes = await query("SELECT id, code, name FROM roles WHERE code = 'user' LIMIT 1");
  if (roleRes.rowCount === 0) {
    return res.status(500).json({ error: 'Таблица ролей не инициализирована. Выполните npm run db:init.' });
  }
  const userRole = roleRes.rows[0];
  const passwordHash = hashPassword(password);

  const insertRes = await query(
    `INSERT INTO users (email, password_hash, full_name, student_group, role_id, is_active)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING id, email, full_name, student_group, is_active, created_at`,
    [email, passwordHash, fullName, studentGroup, userRole.id]
  );

  const created = insertRes.rows[0];
  await issueSession(res, req, created.id);
  await logAudit(created.id, 'REGISTER', 'user', created.id, { email });

  return res.status(201).json({
    user: {
      id: Number(created.id),
      email: created.email,
      full_name: created.full_name,
      student_group: created.student_group,
      role: userRole.code,
      role_name: userRole.name,
      is_active: created.is_active,
      created_at: created.created_at,
    },
  });
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Введите email и пароль.' });
  }

  const result = await query(
    `SELECT u.id, u.email, u.password_hash, u.full_name, u.student_group, u.is_active, u.created_at,
            r.code AS role_code, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1
     LIMIT 1`,
    [email]
  );

  if (result.rowCount === 0) {
    return res.status(401).json({ error: 'Неверный email или пароль.' });
  }

  const user = result.rows[0];
  if (!user.is_active) {
    return res.status(403).json({ error: 'Учётная запись деактивирована администратором.' });
  }

  if (!verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный email или пароль.' });
  }

  // Очистка просроченных сессий (фоновая гигиена)
  await query('DELETE FROM sessions WHERE expires_at <= NOW()').catch(() => {});
  await issueSession(res, req, user.id);
  await logAudit(user.id, 'LOGIN', 'user', user.id, { role: user.role_code });

  return res.json({
    user: {
      id: Number(user.id),
      email: user.email,
      full_name: user.full_name,
      student_group: user.student_group,
      role: user.role_code,
      role_name: user.role_name,
      is_active: user.is_active,
      created_at: user.created_at,
    },
  });
});

router.post('/logout', async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[config.sessionCookieName];
  if (rawToken) {
    await query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(rawToken)]).catch(() => {});
  }
  if (req.user) {
    await logAudit(req.user.id, 'LOGOUT', 'user', req.user.id, {});
  }
  res.setHeader(
    'Set-Cookie',
    buildCookieString(config.sessionCookieName, '', {
      maxAgeSec: 0,
      httpOnly: true,
      sameSite: 'Lax',
      secure: config.isProd,
      path: '/',
    })
  );
  return res.json({ ok: true });
});

router.put('/profile', requireAuth, async (req, res) => {
  const fullName = String(req.body?.full_name ?? req.user.full_name).trim();
  const studentGroup = String(req.body?.student_group ?? req.user.student_group).trim().slice(0, 64);

  if (fullName.length < 2 || fullName.length > 160) {
    return res.status(400).json({ error: 'Имя и фамилия должны содержать от 2 до 160 символов.' });
  }

  const updated = await query(
    `UPDATE users
     SET full_name = $1, student_group = $2
     WHERE id = $3
     RETURNING id, email, full_name, student_group, is_active, created_at`,
    [fullName, studentGroup, req.user.id]
  );

  await logAudit(req.user.id, 'UPDATE_PROFILE', 'user', req.user.id, { full_name: fullName, student_group: studentGroup });

  return res.json({
    user: {
      ...updated.rows[0],
      id: Number(updated.rows[0].id),
      role: req.user.role,
      role_name: req.user.role_name,
    },
  });
});

export default router;
