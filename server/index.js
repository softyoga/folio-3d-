import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { checkDbHealth } from './db.js';
import { attachSessionUser, sameOriginGuard, securityHeaders } from './middleware.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(express.json({ limit: '2mb' }));
app.use(sameOriginGuard);
app.use(attachSessionUser);

// Проверка состояния PostgreSQL
app.get('/api/health', async (req, res) => {
  try {
    const db = await checkDbHealth();
    return res.json({ ok: true, engine: 'PostgreSQL', ...db });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      engine: 'PostgreSQL',
      code: err.code || 'DB_ERROR',
      message: 'Не удалось подключиться к PostgreSQL. Заполните DB_PASSWORD в файле .env и запустите npm run db:init.',
    });
  }
});

// API маршруты
app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api/admin', adminRoutes);

// Запрет доступа к служебным директориям
app.use(['/server', '/db', '/node_modules', '/.env', '/.git'], (req, res) => {
  return res.status(404).send('Not found');
});

// Чистые маршруты для 7 страниц приложения
const PAGE_ROUTES = {
  '/': 'index.html',
  '/catalog': 'catalog.html',
  '/edition': 'edition.html',
  '/studio': 'studio.html',
  '/profile': 'profile.html',
  '/auth': 'auth.html',
  '/admin': 'admin.html',
};

for (const [routePath, fileName] of Object.entries(PAGE_ROUTES)) {
  app.get(routePath, (req, res) => {
    res.sendFile(path.join(ROOT_DIR, fileName));
  });
}

// Статика (HTML, CSS, JS, Three.js vendor, обложки)
app.use('/assets', express.static(path.join(ROOT_DIR, 'assets')));
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/vendor', express.static(path.join(ROOT_DIR, 'vendor')));

app.get(/^\/(index|catalog|edition|studio|profile|auth|admin)\.html$/, (req, res) => {
  res.sendFile(path.join(ROOT_DIR, req.path.slice(1)));
});

// 404 для несуществующих API
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API-метод не найден.' });
});

// Глобальный обработчик ошибок PostgreSQL и Express
app.use((err, req, res, _next) => {
  console.error('[server error]', err.code || '', err.message);

  if (err.code === '23505') {
    return res.status(409).json({ error: 'Запись с таким уникальным значением уже существует.' });
  }
  if (err.code === '23503') {
    return res.status(409).json({ error: 'Нарушение целостности внешних ключей: связанная запись отсутствует или используется.' });
  }
  if (err.code === '22P02' || err.code === '23514') {
    return res.status(400).json({ error: 'Переданы некорректные данные (нарушено ограничение формата или CHECK).' });
  }
  const msg = String(err.message || '');
  const isSaslEmpty = !config.db.password || msg.includes('client password must be a string') || msg.includes('SASL');
  if (isSaslEmpty || err.code === 'ECONNREFUSED' || err.code === '28P01' || err.code === '3D000' || err.code === '42P01') {
    let hint = 'Сервер PostgreSQL недоступен на указанном хосте/порте.';
    if (isSaslEmpty) {
      hint = 'В файле .env не указан пароль PostgreSQL (DB_PASSWORD). Впишите пароль пользователя postgres в .env, затем выполните npm run db:init и перезапустите сервер.';
    } else if (err.code === '28P01') {
      hint = 'Неверный пароль PostgreSQL (DB_PASSWORD в файле .env).';
    } else if (err.code === '3D000') {
      hint = 'База данных folio_db ещё не создана. Выполните команду npm run db:init.';
    } else if (err.code === '42P01') {
      hint = 'Таблицы в PostgreSQL ещё не созданы. Выполните команду npm run db:init.';
    }
    return res.status(503).json({ error: hint });
  }
  return res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

app.listen(config.port, () => {
  console.log(`\n[Фолио] Сервер запущен: http://localhost:${config.port}`);
  console.log(`[Фолио] СУБД: PostgreSQL (${config.db.host}:${config.db.port}/${config.db.database}) — чистый SQL через pg`);
  if (!config.db.password) {
    console.warn('[Фолио] ВНИМАНИЕ: DB_PASSWORD в .env пока пустой. Укажите пароль PostgreSQL и выполните: npm run db:init\n');
  }
});
