import 'dotenv/config';

const connectionString = (process.env.DATABASE_URL || '').trim();
const isLocalDbUrl = connectionString
  ? /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(connectionString)
  : true;
const sslEnabled =
  String(process.env.DB_SSL || '').toLowerCase() === 'true' ||
  Boolean(connectionString && !isLocalDbUrl && String(process.env.DB_SSL || '').toLowerCase() !== 'false');

export const config = {
  port: Number.parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  sessionCookieName: 'folio_session',
  sessionTtlDays: Math.max(1, Number.parseInt(process.env.SESSION_TTL_DAYS || '7', 10)),
  db: {
    connectionString: connectionString || null,
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number.parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'folio_db',
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  },
  seed: {
    adminEmail: (process.env.SEED_ADMIN_EMAIL || 'admin@folio-oak.ru').trim().toLowerCase(),
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'AdminFolio2026!',
    userEmail: (process.env.SEED_USER_EMAIL || 'student@folio-oak.ru').trim().toLowerCase(),
    userPassword: process.env.SEED_USER_PASSWORD || 'StudentFolio2026!',
  },
};
