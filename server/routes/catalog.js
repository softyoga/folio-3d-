import { Router } from 'express';
import { query } from '../db.js';
import { logAudit, requireAuth } from '../middleware.js';

const router = Router();

const ALLOWED_SORTS = {
  newest: 'e.created_at DESC',
  popular: 'e.views_count DESC, e.id ASC',
  title_asc: 'e.title ASC',
  year_desc: 'e.publication_year DESC, e.title ASC',
  rating_desc: 'avg_rating DESC NULLS LAST, e.views_count DESC',
};

const VALID_FORMATS = new Set(['hardcover', 'magazine', 'monograph', 'pocket', 'spread']);

function mapEditionRow(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    category_id: Number(row.category_id),
    category_slug: row.category_slug,
    category_name: row.category_name,
    title: row.title,
    subtitle: row.subtitle,
    issue: row.issue,
    spine_text: row.spine_text,
    description: row.description,
    format: row.format,
    image_url: row.image_url,
    spread_image_url: row.spread_image_url,
    cover_color: row.cover_color,
    spine_color: row.spine_color,
    page_color: row.page_color,
    text_color: row.text_color,
    accent_color: row.accent_color,
    layout_style: row.layout_style,
    scheme_topic: row.scheme_topic,
    publication_year: Number(row.publication_year),
    page_count: Number(row.page_count),
    isbn: row.isbn,
    is_featured: Boolean(row.is_featured),
    is_published: Boolean(row.is_published),
    views_count: Number(row.views_count),
    reviews_count: Number(row.reviews_count ?? 0),
    avg_rating: row.avg_rating !== null && row.avg_rating !== undefined ? Number(row.avg_rating) : null,
    is_favorite: Boolean(row.is_favorite),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

router.get('/categories', async (req, res) => {
  const result = await query(
    `SELECT c.id, c.slug, c.name, c.description, c.sort_order,
            COUNT(e.id) FILTER (WHERE e.is_published = TRUE)::int AS editions_count
     FROM categories c
     LEFT JOIN editions e ON e.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  return res.json({
    categories: result.rows.map((r) => ({ ...r, id: Number(r.id) })),
  });
});

router.get('/editions', async (req, res) => {
  const search = String(req.query.q || '').trim();
  const category = String(req.query.category || '').trim();
  const format = String(req.query.format || '').trim();
  const sortKey = String(req.query.sort || 'popular');
  const featuredOnly = req.query.featured === '1' || req.query.featured === 'true';
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '24', 10)));
  const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
  const offset = (page - 1) * limit;

  const userId = req.user ? req.user.id : null;
  const conditions = ['e.is_published = TRUE'];
  const params = [];

  if (userId !== null) {
    params.push(userId);
  }
  const favExpr = userId !== null
    ? `EXISTS (SELECT 1 FROM favorites f WHERE f.user_id = $1 AND f.edition_id = e.id)`
    : 'FALSE';

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(e.title ILIKE $${idx} OR e.subtitle ILIKE $${idx} OR e.description ILIKE $${idx} OR e.issue ILIKE $${idx} OR c.name ILIKE $${idx})`);
  }

  if (category && category !== 'all') {
    if (/^\d+$/.test(category)) {
      params.push(Number.parseInt(category, 10));
      conditions.push(`e.category_id = $${params.length}`);
    } else {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }
  }

  if (format && format !== 'all' && VALID_FORMATS.has(format)) {
    params.push(format);
    conditions.push(`e.format = $${params.length}`);
  }

  if (featuredOnly) {
    conditions.push('e.is_featured = TRUE');
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const orderClause = ALLOWED_SORTS[sortKey] || ALLOWED_SORTS.popular;

  const countParams = userId !== null ? params.slice(1) : params;
  const countWhere = userId !== null
    ? whereClause.replace(/\$(\d+)/g, (_, n) => `$${Number(n) - 1}`)
    : whereClause;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM editions e
     JOIN categories c ON c.id = e.category_id
     ${countWhere}`,
    countParams
  );
  const total = countRes.rows[0]?.total ?? 0;

  params.push(limit, offset);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const dataRes = await query(
    `SELECT
       e.*,
       c.slug AS category_slug,
       c.name AS category_name,
       COUNT(r.id) FILTER (WHERE r.status = 'published')::int AS reviews_count,
       ROUND(AVG(r.rating) FILTER (WHERE r.status = 'published'), 2) AS avg_rating,
       ${favExpr} AS is_favorite
     FROM editions e
     JOIN categories c ON c.id = e.category_id
     LEFT JOIN reviews r ON r.edition_id = e.id
     ${whereClause}
     GROUP BY e.id, c.id
     ORDER BY ${orderClause}
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params
  );

  return res.json({
    editions: dataRes.rows.map(mapEditionRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

async function findEditionByParam(idOrSlug) {
  const raw = String(idOrSlug || '').trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const r = await query('SELECT id FROM editions WHERE id = $1 LIMIT 1', [Number.parseInt(raw, 10)]);
    return r.rowCount > 0 ? Number(r.rows[0].id) : null;
  }
  const r = await query('SELECT id FROM editions WHERE slug = $1 LIMIT 1', [raw]);
  return r.rowCount > 0 ? Number(r.rows[0].id) : null;
}

router.get('/editions/:idOrSlug', async (req, res) => {
  const editionId = await findEditionByParam(req.params.idOrSlug);
  if (!editionId) {
    return res.status(404).json({ error: 'Издание не найдено.' });
  }

  const isAdmin = req.user?.role === 'admin';
  const trackView = req.query.track !== '0';

  if (trackView) {
    await query('UPDATE editions SET views_count = views_count + 1 WHERE id = $1', [editionId]);
  }

  const userId = req.user ? req.user.id : null;
  const edParams = userId !== null ? [editionId, userId] : [editionId];
  const favExpr = userId !== null
    ? `EXISTS (SELECT 1 FROM favorites f WHERE f.user_id = $2 AND f.edition_id = e.id)`
    : 'FALSE';

  const edRes = await query(
    `SELECT
       e.*,
       c.slug AS category_slug,
       c.name AS category_name,
       COUNT(r.id) FILTER (WHERE r.status = 'published')::int AS reviews_count,
       ROUND(AVG(r.rating) FILTER (WHERE r.status = 'published'), 2) AS avg_rating,
       ${favExpr} AS is_favorite
     FROM editions e
     JOIN categories c ON c.id = e.category_id
     LEFT JOIN reviews r ON r.edition_id = e.id
     WHERE e.id = $1 ${isAdmin ? '' : 'AND e.is_published = TRUE'}
     GROUP BY e.id, c.id
     LIMIT 1`,
    edParams
  );

  if (edRes.rowCount === 0) {
    return res.status(404).json({ error: 'Издание не найдено или скрыто.' });
  }

  const revRes = await query(
    `SELECT r.id, r.edition_id, r.user_id, r.rating, r.comment, r.status, r.created_at, r.updated_at,
            u.full_name AS author_name, u.student_group AS author_group
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.edition_id = $1 ${isAdmin ? '' : "AND r.status = 'published'"}
     ORDER BY r.created_at DESC`,
    [editionId]
  );

  return res.json({
    edition: mapEditionRow(edRes.rows[0]),
    reviews: revRes.rows.map((r) => ({
      ...r,
      id: Number(r.id),
      edition_id: Number(r.edition_id),
      user_id: Number(r.user_id),
      rating: Number(r.rating),
      can_edit: Boolean(req.user && (req.user.role === 'admin' || req.user.id === Number(r.user_id))),
    })),
  });
});

// --- Отзывы (user / admin) ---
router.post('/editions/:idOrSlug/reviews', requireAuth, async (req, res) => {
  const editionId = await findEditionByParam(req.params.idOrSlug);
  if (!editionId) return res.status(404).json({ error: 'Издание не найдено.' });

  const rating = Number.parseInt(req.body?.rating, 10);
  const comment = String(req.body?.comment || '').trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Оценка должна быть целым числом от 1 до 5.' });
  }
  if (comment.length < 3 || comment.length > 2000) {
    return res.status(400).json({ error: 'Текст отзыва должен содержать от 3 до 2000 символов.' });
  }

  const inserted = await query(
    `INSERT INTO reviews (edition_id, user_id, rating, comment, status)
     VALUES ($1, $2, $3, $4, 'published')
     RETURNING id, edition_id, user_id, rating, comment, status, created_at, updated_at`,
    [editionId, req.user.id, rating, comment]
  );

  const row = inserted.rows[0];
  await logAudit(req.user.id, 'CREATE_REVIEW', 'review', row.id, { edition_id: editionId, rating });

  return res.status(201).json({
    review: {
      ...row,
      id: Number(row.id),
      edition_id: Number(row.edition_id),
      user_id: Number(row.user_id),
      rating: Number(row.rating),
      author_name: req.user.full_name,
      author_group: req.user.student_group,
      can_edit: true,
    },
  });
});

router.get('/reviews/my', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT r.id, r.edition_id, r.rating, r.comment, r.status, r.created_at, r.updated_at,
            e.title AS edition_title, e.slug AS edition_slug, e.image_url AS edition_image_url
     FROM reviews r
     JOIN editions e ON e.id = r.edition_id
     WHERE r.user_id = $1
     ORDER BY r.created_at DESC`,
    [req.user.id]
  );
  return res.json({
    reviews: result.rows.map((r) => ({ ...r, id: Number(r.id), edition_id: Number(r.edition_id), rating: Number(r.rating) })),
  });
});

router.put('/reviews/:id', requireAuth, async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID отзыва.' });

  const existing = await query('SELECT id, user_id, rating, comment, status FROM reviews WHERE id = $1', [id]);
  if (existing.rowCount === 0) return res.status(404).json({ error: 'Отзыв не найден.' });

  const row = existing.rows[0];
  if (req.user.role !== 'admin' && Number(row.user_id) !== req.user.id) {
    return res.status(403).json({ error: 'Можно редактировать только собственные отзывы.' });
  }

  const rating = req.body?.rating !== undefined ? Number.parseInt(req.body.rating, 10) : Number(row.rating);
  const comment = req.body?.comment !== undefined ? String(req.body.comment).trim() : row.comment;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Оценка должна быть от 1 до 5.' });
  }
  if (comment.length < 3 || comment.length > 2000) {
    return res.status(400).json({ error: 'Отзыв должен содержать от 3 до 2000 символов.' });
  }

  const updated = await query(
    `UPDATE reviews SET rating = $1, comment = $2 WHERE id = $3
     RETURNING id, edition_id, user_id, rating, comment, status, created_at, updated_at`,
    [rating, comment, id]
  );
  await logAudit(req.user.id, 'UPDATE_REVIEW', 'review', id, { rating });
  return res.json({ review: { ...updated.rows[0], id: Number(updated.rows[0].id) } });
});

router.delete('/reviews/:id', requireAuth, async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID отзыва.' });

  const existing = await query('SELECT id, user_id FROM reviews WHERE id = $1', [id]);
  if (existing.rowCount === 0) return res.status(404).json({ error: 'Отзыв не найден.' });

  if (req.user.role !== 'admin' && Number(existing.rows[0].user_id) !== req.user.id) {
    return res.status(403).json({ error: 'Можно удалять только собственные отзывы.' });
  }

  await query('DELETE FROM reviews WHERE id = $1', [id]);
  await logAudit(req.user.id, 'DELETE_REVIEW', 'review', id, {});
  return res.json({ ok: true });
});

// --- Избранное (user / admin) ---
router.get('/favorites', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT
       e.*,
       c.slug AS category_slug,
       c.name AS category_name,
       COUNT(r.id) FILTER (WHERE r.status = 'published')::int AS reviews_count,
       ROUND(AVG(r.rating) FILTER (WHERE r.status = 'published'), 2) AS avg_rating,
       TRUE AS is_favorite,
       f.created_at AS favorited_at
     FROM favorites f
     JOIN editions e ON e.id = f.edition_id
     JOIN categories c ON c.id = e.category_id
     LEFT JOIN reviews r ON r.edition_id = e.id
     WHERE f.user_id = $1
     GROUP BY e.id, c.id, f.created_at
     ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  return res.json({ favorites: result.rows.map(mapEditionRow) });
});

router.post('/favorites/:editionId', requireAuth, async (req, res) => {
  const editionId = await findEditionByParam(req.params.editionId);
  if (!editionId) return res.status(404).json({ error: 'Издание не найдено.' });

  await query(
    `INSERT INTO favorites (user_id, edition_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.user.id, editionId]
  );
  await logAudit(req.user.id, 'ADD_FAVORITE', 'edition', editionId, {});
  return res.status(201).json({ ok: true, edition_id: editionId, is_favorite: true });
});

router.delete('/favorites/:editionId', requireAuth, async (req, res) => {
  const editionId = await findEditionByParam(req.params.editionId);
  if (!editionId) return res.status(404).json({ error: 'Издание не найдено.' });

  await query('DELETE FROM favorites WHERE user_id = $1 AND edition_id = $2', [req.user.id, editionId]);
  await logAudit(req.user.id, 'REMOVE_FAVORITE', 'edition', editionId, {});
  return res.json({ ok: true, edition_id: editionId, is_favorite: false });
});

// --- Сохранённые 3D-сцены студии (user / admin) ---
router.get('/projects', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT p.id, p.user_id, p.edition_id, p.name, p.preset, p.aspect_ratio, p.config_json,
            p.created_at, p.updated_at, e.title AS edition_title, e.slug AS edition_slug
     FROM studio_projects p
     LEFT JOIN editions e ON e.id = p.edition_id
     WHERE p.user_id = $1
     ORDER BY p.updated_at DESC
     LIMIT 30`,
    [req.user.id]
  );
  return res.json({
    projects: result.rows.map((p) => ({
      ...p,
      id: Number(p.id),
      user_id: Number(p.user_id),
      edition_id: p.edition_id ? Number(p.edition_id) : null,
    })),
  });
});

router.post('/projects', requireAuth, async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 180);
  const preset = String(req.body?.preset || 'grid').trim().slice(0, 40);
  const aspectRatio = String(req.body?.aspect_ratio || '3:4').trim().slice(0, 16);
  const configJson = req.body?.config_json ?? {};
  let editionId = null;

  if (!name) return res.status(400).json({ error: 'Укажите название 3D-сцены.' });
  if (req.body?.edition_id) {
    editionId = await findEditionByParam(req.body.edition_id);
  } else if (req.body?.edition_slug) {
    editionId = await findEditionByParam(req.body.edition_slug);
  }

  const inserted = await query(
    `INSERT INTO studio_projects (user_id, edition_id, name, preset, aspect_ratio, config_json)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING id, user_id, edition_id, name, preset, aspect_ratio, config_json, created_at, updated_at`,
    [req.user.id, editionId, name, preset, aspectRatio, JSON.stringify(configJson)]
  );
  const row = inserted.rows[0];
  await logAudit(req.user.id, 'SAVE_PROJECT', 'studio_project', row.id, { name, preset });
  return res.status(201).json({ project: { ...row, id: Number(row.id) } });
});

router.delete('/projects/:id', requireAuth, async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Некорректный ID проекта.' });

  const result = await query('DELETE FROM studio_projects WHERE id = $1 AND user_id = $2 RETURNING id', [id, req.user.id]);
  if (result.rowCount === 0) return res.status(404).json({ error: 'Проект не найден.' });

  await logAudit(req.user.id, 'DELETE_PROJECT', 'studio_project', id, {});
  return res.json({ ok: true });
});

export default router;
