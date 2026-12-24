import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from './config.js';
import { hashPassword } from './security.js';
import { SEED_CATEGORIES, SEED_EDITIONS, SEED_REVIEWS, SEED_ROLES } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, '../db/schema.sql');

async function ensureDatabaseExists() {
  const safeDbName = config.db.database.replace(/[^a-zA-Z0-9_]/g, '');
  if (!safeDbName) throw new Error('Некорректное имя базы данных DB_NAME');

  const adminClient = new pg.Client({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: 'postgres',
    ssl: config.db.ssl,
    connectionTimeoutMillis: 5_000,
  });

  await adminClient.connect();
  try {
    const check = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [safeDbName]);
    if (check.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${safeDbName}" ENCODING 'UTF8'`);
      console.log(`[db:init] Создана база данных "${safeDbName}"`);
    } else {
      console.log(`[db:init] База данных "${safeDbName}" уже существует`);
    }
  } finally {
    await adminClient.end();
  }
}

export async function runDbInit() {
  if (!config.db.connectionString && !config.db.password) {
    console.error('[db:init] Ошибка: в файле .env не заполнен параметр DB_PASSWORD (или DATABASE_URL).');
    console.error('Откройте .env и укажите пароль пользователя PostgreSQL (DB_USER=' + config.db.user + '), затем повторите npm run db:init.');
    process.exitCode = 1;
    return false;
  }

  if (!config.db.connectionString) {
    await ensureDatabaseExists();
  }

  const client = new pg.Client(
    config.db.connectionString
      ? {
          connectionString: config.db.connectionString,
          ssl: config.db.ssl,
          connectionTimeoutMillis: 10_000,
        }
      : {
          host: config.db.host,
          port: config.db.port,
          user: config.db.user,
          password: config.db.password,
          database: config.db.database,
          ssl: config.db.ssl,
          connectionTimeoutMillis: 5_000,
        }
  );

  await client.connect();
  try {
    const schemaSql = await fs.readFile(SCHEMA_PATH, 'utf-8');
    await client.query(schemaSql);
    console.log('[db:init] Схема из 9 связанных таблиц применена (db/schema.sql)');

    await client.query('BEGIN');

    // 1. Роли
    for (const r of SEED_ROLES) {
      await client.query(
        `INSERT INTO roles (code, name, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (code) DO UPDATE
           SET name = EXCLUDED.name, description = EXCLUDED.description`,
        [r.code, r.name, r.description]
      );
    }
    const roleRows = await client.query('SELECT id, code FROM roles');
    const roleIdByCode = Object.fromEntries(roleRows.rows.map((r) => [r.code, r.id]));

    // 2. Администратор и студент (идемпотентно)
    const adminRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, student_group, role_id, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id
       RETURNING id`,
      [config.seed.adminEmail, hashPassword(config.seed.adminPassword), 'Администратор Фолио', 'Преподаватель', roleIdByCode.admin]
    );
    const adminId = adminRes.rows[0].id;

    const studentRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, student_group, role_id, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [config.seed.userEmail, hashPassword(config.seed.userPassword), 'Сундетбаев Владислав', '3ВБ2', roleIdByCode.user]
    );
    const studentId = studentRes.rows[0].id;

    // 3. Категории
    for (const cat of SEED_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (slug, name, description, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO UPDATE
           SET name = EXCLUDED.name, description = EXCLUDED.description, sort_order = EXCLUDED.sort_order`,
        [cat.slug, cat.name, cat.description, cat.sort_order]
      );
    }
    const catRows = await client.query('SELECT id, slug FROM categories');
    const catIdBySlug = Object.fromEntries(catRows.rows.map((c) => [c.slug, c.id]));

    // 4. Издания
    for (const ed of SEED_EDITIONS) {
      await client.query(
        `INSERT INTO editions (
          slug, category_id, created_by, title, subtitle, issue, spine_text, description,
          format, image_url, spread_image_url, cover_color, spine_color, page_color,
          text_color, accent_color, layout_style, scheme_topic, publication_year,
          page_count, isbn, is_featured, is_published, views_count
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,TRUE,$23)
        ON CONFLICT (slug) DO NOTHING`,
        [
          ed.slug,
          catIdBySlug[ed.category_slug],
          adminId,
          ed.title,
          ed.subtitle,
          ed.issue,
          ed.spine_text,
          ed.description,
          ed.format,
          ed.image_url,
          ed.spread_image_url,
          ed.cover_color,
          ed.spine_color,
          ed.page_color,
          ed.text_color,
          ed.accent_color,
          ed.layout_style,
          ed.scheme_topic,
          ed.publication_year,
          ed.page_count,
          ed.isbn,
          ed.is_featured,
          ed.views_count,
        ]
      );
    }
    const edRows = await client.query('SELECT id, slug, title FROM editions');
    const edBySlug = Object.fromEntries(edRows.rows.map((e) => [e.slug, e]));

    // 5. Демо-избранное
    for (const slug of ['agronomy-manual', 'greenhouse-iot']) {
      if (edBySlug[slug]) {
        await client.query(
          `INSERT INTO favorites (user_id, edition_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [studentId, edBySlug[slug].id]
        );
      }
    }

    // 6. Демо-отзывы (добавляются только если отзывов ещё нет)
    const revCount = await client.query('SELECT COUNT(*)::int AS cnt FROM reviews');
    if (revCount.rows[0].cnt === 0) {
      for (const rev of SEED_REVIEWS) {
        const target = edBySlug[rev.edition_slug];
        if (!target) continue;
        await client.query(
          `INSERT INTO reviews (edition_id, user_id, rating, comment, status)
           VALUES ($1, $2, $3, $4, 'published')`,
          [target.id, studentId, rev.rating, rev.comment]
        );
      }
    }

    // 7. Демо 3D-сцена
    const projCount = await client.query('SELECT COUNT(*)::int AS cnt FROM studio_projects');
    if (projCount.rows[0].cnt === 0 && edBySlug['agronomy-manual']) {
      await client.query(
        `INSERT INTO studio_projects (user_id, edition_id, name, preset, aspect_ratio, config_json)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [
          studentId,
          edBySlug['agronomy-manual'].id,
          'Агрономия — разворот со схемой',
          'flip',
          '4:3',
          JSON.stringify({
            preset: 'flip',
            aspectRatio: '4:3',
            openAngle: 142,
            backgroundTheme: 'warm-stone',
            editionSlug: 'agronomy-manual',
          }),
        ]
      );
    }

    // 8. Стартовая запись в аудите
    const logCount = await client.query('SELECT COUNT(*)::int AS cnt FROM audit_logs');
    if (logCount.rows[0].cnt === 0) {
      await client.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES ($1, 'DB_INIT', 'system', 'schema_v1', $2::jsonb)`,
        [adminId, JSON.stringify({ tables: 9, editions: edRows.rowCount, categories: catRows.rowCount })]
      );
    }

    await client.query('COMMIT');
    console.log('[db:init] Начальные данные успешно загружены.');
    console.log(`  Администратор: ${config.seed.adminEmail} / ${config.seed.adminPassword}`);
    console.log(`  Пользователь:  ${config.seed.userEmail} / ${config.seed.userPassword}`);
    return true;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[db:init] Ошибка инициализации PostgreSQL:', err.message);
    process.exitCode = 1;
    return false;
  } finally {
    await client.end();
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  runDbInit();
}
