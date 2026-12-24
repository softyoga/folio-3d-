-- Схема базы данных PostgreSQL для веб-приложения «Фолио ОАК»
-- Чистый SQL без ORM и без SQLite.
-- Содержит 9 связанных таблиц с внешними ключами (FK), ограничениями CHECK и индексами.

-- 1. Роли доступа (минимум 3: guest, user, admin)
CREATE TABLE IF NOT EXISTS roles (
  id          SMALLSERIAL PRIMARY KEY,
  code        VARCHAR(32) NOT NULL UNIQUE
                CHECK (code IN ('guest', 'user', 'admin')),
  name        VARCHAR(80) NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

-- 2. Пользователи системы
CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     VARCHAR(160) NOT NULL,
  student_group VARCHAR(64) NOT NULL DEFAULT '',
  role_id       SMALLINT NOT NULL REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Серверные сессии (хранятся только SHA-256 хеши токенов)
CREATE TABLE IF NOT EXISTS sessions (
  id         BIGSERIAL PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  user_agent VARCHAR(320) NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Категории (дисциплины / разделы каталога)
CREATE TABLE IF NOT EXISTS categories (
  id          BIGSERIAL PRIMARY KEY,
  slug        VARCHAR(80) NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Издания (книги, монографии, журналы, атласы)
CREATE TABLE IF NOT EXISTS editions (
  id               BIGSERIAL PRIMARY KEY,
  slug             VARCHAR(120) NOT NULL UNIQUE,
  category_id      BIGINT NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  created_by       BIGINT REFERENCES users(id) ON DELETE SET NULL,
  title            VARCHAR(180) NOT NULL,
  subtitle         VARCHAR(280) NOT NULL DEFAULT '',
  issue            VARCHAR(120) NOT NULL DEFAULT '',
  spine_text       VARCHAR(180) NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  format           VARCHAR(32) NOT NULL DEFAULT 'hardcover'
                     CHECK (format IN ('hardcover', 'magazine', 'monograph', 'pocket', 'spread')),
  image_url        VARCHAR(512) NOT NULL DEFAULT '/assets/images/cover_agronomy.jpg',
  spread_image_url VARCHAR(512) NOT NULL DEFAULT '/assets/images/cover_oak_campus.jpg',
  cover_color      CHAR(7) NOT NULL DEFAULT '#1F5E3B'
                     CHECK (cover_color ~ '^#[0-9A-Fa-f]{6}$'),
  spine_color      CHAR(7) NOT NULL DEFAULT '#143D26'
                     CHECK (spine_color ~ '^#[0-9A-Fa-f]{6}$'),
  page_color       CHAR(7) NOT NULL DEFAULT '#F6F3EB'
                     CHECK (page_color ~ '^#[0-9A-Fa-f]{6}$'),
  text_color       CHAR(7) NOT NULL DEFAULT '#FBF8F1'
                     CHECK (text_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color     CHAR(7) NOT NULL DEFAULT '#B4691E'
                     CHECK (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  layout_style     VARCHAR(32) NOT NULL DEFAULT 'swiss'
                     CHECK (layout_style IN ('swiss', 'editorial', 'poster')),
  scheme_topic     VARCHAR(40) NOT NULL DEFAULT 'agronomy',
  publication_year SMALLINT NOT NULL DEFAULT 2026
                     CHECK (publication_year BETWEEN 1900 AND 2100),
  page_count       INTEGER NOT NULL DEFAULT 120
                     CHECK (page_count BETWEEN 1 AND 5000),
  isbn             VARCHAR(40) NOT NULL DEFAULT '',
  is_featured      BOOLEAN NOT NULL DEFAULT FALSE,
  is_published     BOOLEAN NOT NULL DEFAULT TRUE,
  views_count      INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Избранные издания пользователей (связь многие-ко-многим)
CREATE TABLE IF NOT EXISTS favorites (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  edition_id BIGINT NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, edition_id)
);

-- 7. Отзывы и оценки изданий
CREATE TABLE IF NOT EXISTS reviews (
  id         BIGSERIAL PRIMARY KEY,
  edition_id BIGINT NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL CHECK (char_length(trim(comment)) >= 3),
  status     VARCHAR(24) NOT NULL DEFAULT 'published'
               CHECK (status IN ('published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Сохранённые 3D-сцены студии пользователей
CREATE TABLE IF NOT EXISTS studio_projects (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  edition_id   BIGINT REFERENCES editions(id) ON DELETE SET NULL,
  name         VARCHAR(180) NOT NULL,
  preset       VARCHAR(40) NOT NULL DEFAULT 'grid',
  aspect_ratio VARCHAR(16) NOT NULL DEFAULT '3:4',
  config_json  JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Журнал аудита действий пользователей и администраторов
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(64) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id   VARCHAR(80) NOT NULL DEFAULT '',
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Индексы для быстрых выборок и JOIN-запросов
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_editions_category_id ON editions(category_id);
CREATE INDEX IF NOT EXISTS idx_editions_published_featured ON editions(is_published, is_featured);
CREATE INDEX IF NOT EXISTS idx_editions_created_at ON editions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_edition_id ON favorites(edition_id);
CREATE INDEX IF NOT EXISTS idx_reviews_edition_id ON reviews(edition_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_studio_projects_user_id ON studio_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- Триггерная функция автообновления поля updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_editions_updated_at ON editions;
CREATE TRIGGER trg_editions_updated_at
  BEFORE UPDATE ON editions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON reviews;
CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_studio_projects_updated_at ON studio_projects;
CREATE TRIGGER trg_studio_projects_updated_at
  BEFORE UPDATE ON studio_projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
