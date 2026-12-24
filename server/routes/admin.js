import { Router } from 'express';
import { query } from '../db.js';
import { logAudit, requireRole } from '../middleware.js';
import { hashPassword, isValidHexColor, sanitizeUrl, slugify } from '../security.js';

const router = Router();

// Все маршруты админ-панели строго защищены проверкой роли admin на сервере
router.use(requireRole('admin'));

const VALID_FORMATS = new Set(['hardcover', 'magazine', 'monograph', 'pocket', 'spread']);
const VALID_LAYOUTS = new Set(['swiss', 'editorial', 'poster']);
const VALID_TOPICS = new Set(['agronomy', 'agrotech', 'botany', 'veterinary', 'greenhouse', 'campus']);

router.get('/stats', async (req, res) => {
  const [countsRes, dbRes, topEdRes] = await Promise.all([
    query(`
      SELECT
        (SELECT COUNT(*)::int FROM editions) AS editions_total,
        (SELECT COUNT(*)::int FROM editions WHERE is_published = TRUE) AS editions_published,
        (SELECT COUNT(*)::int FROM categories) AS categories_total,
        (SELECT COUNT(*)::int FROM users) AS users_total,
        (SELECT COUNT(*)::int FROM reviews) AS reviews_total,
        (SELECT COUNT(*)::int FROM favorites) AS favorites_total,
        (SELECT COUNT(*)::int FROM studio_projects) AS projects_total,
        (SELECT COUNT(*)::int FROM audit_logs) AS audit_total,
        (SELECT COALESCE(SUM(views_count), 0)::int FROM editions) AS total_views
    `),
    query('SELECT current_database() AS db_name, version() AS pg_version'),
    query(`
      SELECT e.id, e.title, e.views_count, c.name AS category_name,
             COUNT(r.id)::int AS reviews_count
      FROM editions e
      JOIN categories c ON c.id = e.category_id
      LEFT JOIN reviews r ON r.edition_id = e.id
      GROUP BY e.id, c.id
      ORDER BY e.views_count DESC
      LIMIT 5
    `),
  ]);

  return res.json({
    stats: countsRes.rows[0],
    database: {
      engine: 'PostgreSQL',
      name: dbRes.rows[0].db_name,
      version: String(dbRes.rows[0].pg_version).split(',')[0],
      tables_count: 9,
    },
    topEditions: topEdRes.rows.map((r) => ({ ...r, id: Number(r.id) })),
  });
});

// ======================== CRUD: ИЗДАНИЯ ========================
router.get('/editions', async (req, res) => {
  const search = String(req.query.q || '').trim();
  const params = [];
  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = 'WHERE e.title ILIKE $1 OR e.subtitle ILIKE $1 OR e.issue ILIKE $1 OR c.name ILIKE $1';
  }
  const result = await query(
    `SELECT e.*, c.name AS category_name, c.slug AS category_slug,
            COUNT(DISTINCT r.id)::int AS reviews_count,
            COUNT(DISTINCT f.user_id)::int AS favorites_count
     FROM editions e
     JOIN categories c ON c.id = e.category_id
     LEFT JOIN reviews r ON r.edition_id = e.id
     LEFT JOIN favorites f ON f.edition_id = e.id
     ${where}
     GROUP BY e.id, c.id
     ORDER BY e.id DESC`,
    params
  );
  return res.json({
    editions: result.rows.map((r) => ({
      ...r,
      id: Number(r.id),
      category_id: Number(r.category_id),
      publication_year: Number(r.publication_year),
      page_count: Number(r.page_count),
      views_count: Number(r.views_count),
    })),
  });
});

function validateEditionBody(body, isUpdate = false) {
  const errors = [];
  const title = String(body?.title ?? '').trim();
  if (!isUpdate || body?.title !== undefined) {
    if (title.length < 2 || title.length > 180) errors.push('Название должно содержать от 2 до 180 символов.');
  }
  const categoryId = body?.category_id !== undefined ? Number.parseInt(body.category_id, 10) : null;
  if (!isUpdate && (!Number.isInteger(categoryId) || categoryId <= 0)) {
    errors.push('Выберите категорию издания.');
  }
  const format = body?.format ? String(body.format).trim() : 'hardcover';
  if (!VALID_FORMATS.has(format)) errors.push('Недопустимый формат издания.');

  const layoutStyle = body?.layout_style ? String(body.layout_style).trim() : 'swiss';
  if (!VALID_LAYOUTS.has(layoutStyle)) errors.push('Недопустимый стиль обложки.');

  const year = body?.publication_year !== undefined && body?.publication_year !== '' ? Number.parseInt(body.publication_year, 10) : 2026;
  if (!Number.isInteger(year) || year < 1900 || year > 2100) errors.push('Год издания должен быть между 1900 и 2100.');

  const pages = body?.page_count !== undefined && body?.page_count !== '' ? Number.parseInt(body.page_count, 10) : 120;
  if (!Number.isInteger(pages) || pages < 1 || pages > 5000) errors.push('Количество страниц: от 1 до 5000.');

  return {
    errors,
    data: {
      title,
      subtitle: String(body?.subtitle ?? '').trim().slice(0, 280),
      issue: String(body?.issue ?? '').trim().slice(0, 120),
      spine_text: String(body?.spine_text ?? title).trim().slice(0, 180),
      description: String(body?.description ?? '').trim().slice(0, 4000),
      category_id: categoryId,
      slug: body?.slug ? slugify(body.slug) : slugify(title),
      format,
      image_url: sanitizeUrl(body?.image_url, '/assets/images/cover_agronomy.jpg'),
      spread_image_url: sanitizeUrl(body?.spread_image_url, '/assets/images/cover_oak_campus.jpg'),
      cover_color: isValidHexColor(body?.cover_color) ? body.cover_color.trim().toUpperCase() : '#1F5E3B',
      spine_color: isValidHexColor(body?.spine_color) ? body.spine_color.trim().toUpperCase() : '#143D26',
      page_color: isValidHexColor(body?.page_color) ? body.page_color.trim().toUpperCase() : '#F6F3EB',
      text_color: isValidHexColor(body?.text_color) ? body.text_color.trim().toUpperCase() : '#FBF8F1',
      accent_color: isValidHexColor(body?.accent_color) ? body.accent_color.trim().toUpperCase() : '#B4691E',
      layout_style: layoutStyle,
      scheme_topic: VALID_TOPICS.has(body?.scheme_topic) ? body.scheme_topic : 'agronomy',
      publication_year: year,
      page_count: pages,
      isbn: String(body?.isbn ?? '').trim().slice(0, 40),
      is_featured: Boolean(body?.is_featured),
      is_published: body?.is_published === undefined ? true : Boolean(body.is_published),
    },
  };
}

router.post('/editions', async (req, res) => {
  const { errors, data } = validateEditionBody(req.body, false);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  let uniqueSlug = data.slug;
  const dup = await query('SELECT id FROM editions WHERE slug = $1', [uniqueSlug]);
  if (dup.rowCount > 0) uniqueSlug = `${uniqueSlug}-${Date.now().toString().slice(-4)}`;

  const inserted = await query(
    `INSERT INTO editions (
      slug, category_id, created_by, title, subtitle, issue, spine_text, description,
      format, image_url, spread_image_url, cover_color, spine_color, page_color,
      text_color, accent_color, layout_style, scheme_topic, publication_year,
      page_count, isbn, is_featured, is_published
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
    RETURNING *`,
    [
      uniqueSlug, data.category_id, req.user.id, data.title, data.subtitle, data.issue,
      data.spine_text, data.description, data.format, data.image_url, data.spread_image_url,
      data.cover_color, data.spine_color, data.page_color, data.text_color, data.accent_color,
      data.layout_style, data.scheme_topic, data.publication_year, data.page_count, data.isbn,
      data.is_featured, data.is_published,
    ]
  );

  const row = inserted.rows[0];
  await logAudit(req.user.id, 'CREATE_EDITION', 'edition', row.id, { title: row.title, slug: row.slug });
  return res.status(201).json({ edition: { ...row, id: Number(row.id) } });
});

router.put('/editions/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID издания.' });

  const existingRes = await query('SELECT * FROM editions WHERE id = $1', [id]);
  if (existingRes.rowCount === 0) return res.status(404).json({ error: 'Издание не найдено.' });
  const cur = existingRes.rows[0];

  const merged = { ...cur, ...req.body };
  const { errors, data } = validateEditionBody(merged, true);
  if (errors.length > 0) return res.status(400).json({ error: errors.join(' ') });

  const categoryId = Number.parseInt(merged.category_id, 10);
  const updated = await query(
    `UPDATE editions SET
       category_id = $1, title = $2, subtitle = $3, issue = $4, spine_text = $5,
       description = $6, format = $7, image_url = $8, spread_image_url = $9,
       cover_color = $10, spine_color = $11, page_color = $12, text_color = $13,
       accent_color = $14, layout_style = $15, scheme_topic = $16,
       publication_year = $17, page_count = $18, isbn = $19,
       is_featured = $20, is_published = $21
     WHERE id = $22
     RETURNING *`,
    [
      categoryId, data.title, data.subtitle, data.issue, data.spine_text,
      data.description, data.format, data.image_url, data.spread_image_url,
      data.cover_color, data.spine_color, data.page_color, data.text_color,
      data.accent_color, data.layout_style, data.scheme_topic,
      data.publication_year, data.page_count, data.isbn,
      data.is_featured, data.is_published, id,
    ]
  );

  await logAudit(req.user.id, 'UPDATE_EDITION', 'edition', id, { title: updated.rows[0].title });
  return res.json({ edition: { ...updated.rows[0], id: Number(updated.rows[0].id) } });
});

router.delete('/editions/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID издания.' });

  const deleted = await query('DELETE FROM editions WHERE id = $1 RETURNING id, title', [id]);
  if (deleted.rowCount === 0) return res.status(404).json({ error: 'Издание не найдено.' });

  await logAudit(req.user.id, 'DELETE_EDITION', 'edition', id, { title: deleted.rows[0].title });
  return res.json({ ok: true });
});

// ======================== CRUD: КАТЕГОРИИ ========================
router.get('/categories', async (req, res) => {
  const result = await query(
    `SELECT c.*, COUNT(e.id)::int AS editions_count
     FROM categories c
     LEFT JOIN editions e ON e.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.id ASC`
  );
  return res.json({ categories: result.rows.map((c) => ({ ...c, id: Number(c.id) })) });
});

router.post('/categories', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim().slice(0, 500);
  const sortOrder = Number.parseInt(req.body?.sort_order ?? 0, 10) || 0;
  const slug = req.body?.slug ? slugify(req.body.slug) : slugify(name);

  if (name.length < 2 || name.length > 120) {
    return res.status(400).json({ error: 'Название категории: от 2 до 120 символов.' });
  }

  const inserted = await query(
    `INSERT INTO categories (slug, name, description, sort_order)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [slug, name, description, sortOrder]
  );
  await logAudit(req.user.id, 'CREATE_CATEGORY', 'category', inserted.rows[0].id, { name });
  return res.status(201).json({ category: { ...inserted.rows[0], id: Number(inserted.rows[0].id) } });
});

router.put('/categories/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID категории.' });

  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim().slice(0, 500);
  const sortOrder = Number.parseInt(req.body?.sort_order ?? 0, 10) || 0;
  if (name.length < 2 || name.length > 120) {
    return res.status(400).json({ error: 'Название категории: от 2 до 120 символов.' });
  }

  const updated = await query(
    `UPDATE categories SET name = $1, description = $2, sort_order = $3 WHERE id = $4 RETURNING *`,
    [name, description, sortOrder, id]
  );
  if (updated.rowCount === 0) return res.status(404).json({ error: 'Категория не найдена.' });

  await logAudit(req.user.id, 'UPDATE_CATEGORY', 'category', id, { name });
  return res.json({ category: { ...updated.rows[0], id: Number(updated.rows[0].id) } });
});

router.delete('/categories/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID категории.' });

  const linked = await query('SELECT COUNT(*)::int AS cnt FROM editions WHERE category_id = $1', [id]);
  if (linked.rows[0].cnt > 0) {
    return res.status(409).json({
      error: `Невозможно удалить категорию: к ней привязано изданий (${linked.rows[0].cnt}). Сначала перенесите или удалите издания.`,
    });
  }

  const deleted = await query('DELETE FROM categories WHERE id = $1 RETURNING id, name', [id]);
  if (deleted.rowCount === 0) return res.status(404).json({ error: 'Категория не найдена.' });

  await logAudit(req.user.id, 'DELETE_CATEGORY', 'category', id, { name: deleted.rows[0].name });
  return res.json({ ok: true });
});

// ======================== CRUD: ПОЛЬЗОВАТЕЛИ И РОЛИ ========================
router.get('/roles', async (req, res) => {
  const result = await query('SELECT id, code, name, description FROM roles ORDER BY id ASC');
  return res.json({ roles: result.rows });
});

router.get('/users', async (req, res) => {
  const result = await query(
    `SELECT u.id, u.email, u.full_name, u.student_group, u.is_active, u.created_at, u.updated_at,
            r.code AS role_code, r.name AS role_name,
            COUNT(DISTINCT rv.id)::int AS reviews_count,
            COUNT(DISTINCT f.edition_id)::int AS favorites_count,
            COUNT(DISTINCT p.id)::int AS projects_count
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN reviews rv ON rv.user_id = u.id
     LEFT JOIN favorites f ON f.user_id = u.id
     LEFT JOIN studio_projects p ON p.user_id = u.id
     GROUP BY u.id, r.id
     ORDER BY u.id ASC`
  );
  return res.json({ users: result.rows.map((u) => ({ ...u, id: Number(u.id) })) });
});

router.post('/users', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const fullName = String(req.body?.full_name || '').trim();
  const studentGroup = String(req.body?.student_group || '').trim().slice(0, 64);
  const password = String(req.body?.password || '');
  const roleCode = String(req.body?.role_code || 'user').trim();
  const isActive = req.body?.is_active === undefined ? true : Boolean(req.body.is_active);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Некорректный email.' });
  if (fullName.length < 2) return res.status(400).json({ error: 'Укажите имя и фамилию.' });
  if (password.length < 6) return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов.' });

  const roleRes = await query('SELECT id, code FROM roles WHERE code = $1', [roleCode]);
  if (roleRes.rowCount === 0) return res.status(400).json({ error: 'Недопустимая роль.' });

  const inserted = await query(
    `INSERT INTO users (email, password_hash, full_name, student_group, role_id, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, email, full_name, student_group, is_active, created_at`,
    [email, hashPassword(password), fullName, studentGroup, roleRes.rows[0].id, isActive]
  );

  await logAudit(req.user.id, 'CREATE_USER', 'user', inserted.rows[0].id, { email, role: roleCode });
  return res.status(201).json({ user: { ...inserted.rows[0], id: Number(inserted.rows[0].id), role_code: roleCode } });
});

router.put('/users/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID пользователя.' });

  const curRes = await query(
    `SELECT u.*, r.code AS role_code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
    [id]
  );
  if (curRes.rowCount === 0) return res.status(404).json({ error: 'Пользователь не найден.' });
  const cur = curRes.rows[0];

  const fullName = req.body?.full_name !== undefined ? String(req.body.full_name).trim() : cur.full_name;
  const studentGroup = req.body?.student_group !== undefined ? String(req.body.student_group).trim().slice(0, 64) : cur.student_group;
  const roleCode = req.body?.role_code !== undefined ? String(req.body.role_code).trim() : cur.role_code;
  const isActive = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : cur.is_active;

  if (id === req.user.id && (!isActive || roleCode !== 'admin')) {
    return res.status(400).json({ error: 'Нельзя заблокировать или понизить роль самому себе.' });
  }

  const roleRes = await query('SELECT id FROM roles WHERE code = $1', [roleCode]);
  if (roleRes.rowCount === 0) return res.status(400).json({ error: 'Указана недопустимая роль.' });

  if (req.body?.password && String(req.body.password).length >= 6) {
    await query(
      `UPDATE users SET full_name=$1, student_group=$2, role_id=$3, is_active=$4, password_hash=$5 WHERE id=$6`,
      [fullName, studentGroup, roleRes.rows[0].id, isActive, hashPassword(String(req.body.password)), id]
    );
  } else {
    await query(
      `UPDATE users SET full_name=$1, student_group=$2, role_id=$3, is_active=$4 WHERE id=$5`,
      [fullName, studentGroup, roleRes.rows[0].id, isActive, id]
    );
  }

  await logAudit(req.user.id, 'UPDATE_USER', 'user', id, { role: roleCode, is_active: isActive });
  return res.json({ ok: true });
});

router.delete('/users/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID пользователя.' });
  if (id === req.user.id) return res.status(400).json({ error: 'Нельзя удалить собственную учётную запись.' });

  const deleted = await query('DELETE FROM users WHERE id = $1 RETURNING id, email', [id]);
  if (deleted.rowCount === 0) return res.status(404).json({ error: 'Пользователь не найден.' });

  await logAudit(req.user.id, 'DELETE_USER', 'user', id, { email: deleted.rows[0].email });
  return res.json({ ok: true });
});

// ======================== МОДЕРАЦИЯ ОТЗЫВОВ ========================
router.get('/reviews', async (req, res) => {
  const result = await query(
    `SELECT r.id, r.rating, r.comment, r.status, r.created_at, r.updated_at,
            u.full_name AS author_name, u.email AS author_email,
            e.id AS edition_id, e.title AS edition_title, e.slug AS edition_slug
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     JOIN editions e ON e.id = r.edition_id
     ORDER BY r.created_at DESC`
  );
  return res.json({
    reviews: result.rows.map((r) => ({ ...r, id: Number(r.id), edition_id: Number(r.edition_id), rating: Number(r.rating) })),
  });
});

router.put('/reviews/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID отзыва.' });

  const status = req.body?.status;
  if (status && status !== 'published' && status !== 'hidden') {
    return res.status(400).json({ error: 'Статус должен быть published или hidden.' });
  }
  const cur = await query('SELECT rating, comment, status FROM reviews WHERE id = $1', [id]);
  if (cur.rowCount === 0) return res.status(404).json({ error: 'Отзыв не найден.' });

  const nextStatus = status || cur.rows[0].status;
  const nextRating = req.body?.rating !== undefined ? Number.parseInt(req.body.rating, 10) : Number(cur.rows[0].rating);
  const nextComment = req.body?.comment !== undefined ? String(req.body.comment).trim() : cur.rows[0].comment;

  await query(
    'UPDATE reviews SET status = $1, rating = $2, comment = $3 WHERE id = $4',
    [nextStatus, nextRating, nextComment, id]
  );
  await logAudit(req.user.id, 'MODERATE_REVIEW', 'review', id, { status: nextStatus });
  return res.json({ ok: true });
});

router.delete('/reviews/:id', async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID отзыва.' });

  const deleted = await query('DELETE FROM reviews WHERE id = $1 RETURNING id', [id]);
  if (deleted.rowCount === 0) return res.status(404).json({ error: 'Отзыв не найден.' });

  await logAudit(req.user.id, 'DELETE_REVIEW_ADMIN', 'review', id, {});
  return res.json({ ok: true });
});

// ======================== ЖУРНАЛ АУДИТА ========================
router.get('/audit-logs', async (req, res) => {
  const limit = Math.min(200, Math.max(10, Number.parseInt(req.query.limit || '60', 10)));
  const result = await query(
    `SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, a.created_at,
            u.email AS user_email, u.full_name AS user_name
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.json({
    logs: result.rows.map((l) => ({ ...l, id: Number(l.id) })),
  });
});

export default router;
