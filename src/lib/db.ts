import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import { hashPassword } from './crypto';
import {
  SEED_ALTERNATIVES,
  SEED_ASSUMPTIONS,
  SEED_CRITERIA,
  SEED_ROLES,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed-data';
import type { Alternative, Assumptions, Criterion, SiteSettings } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __spkMysqlPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __spkDbInitPromise: Promise<void> | undefined;
}

function getDbConfig() {
  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD ?? '',
    database: process.env.MYSQL_DATABASE || 'spk_erp_smart',
  };
}

export function getPool(): Pool {
  if (!globalThis.__spkMysqlPool) {
    const cfg = getDbConfig();
    globalThis.__spkMysqlPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
    });
  }
  return globalThis.__spkMysqlPool;
}

async function columnExists(pool: Pool, dbName: string, table: string, column: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1 AS ok FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [dbName, table, column],
  );
  return rows.length > 0;
}

async function initializeDatabase(): Promise<void> {
  const cfg = getDbConfig();

  // Ensure database exists first
  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    charset: 'utf8mb4',
  });
  try {
    await bootstrapConn.execute(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/[^a-zA-Z0-9_]/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await bootstrapConn.end();
  }

  const pool = getPool();

  // Create all 11 tables idempotently
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`roles\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`slug\` VARCHAR(32) NOT NULL UNIQUE,
      \`name\` VARCHAR(64) NOT NULL,
      \`permissions_json\` JSON NOT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`users\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`role_id\` INT NOT NULL,
      \`full_name\` VARCHAR(120) NOT NULL,
      \`username\` VARCHAR(64) NOT NULL UNIQUE,
      \`email\` VARCHAR(160) NOT NULL UNIQUE,
      \`password_hash\` VARCHAR(255) NOT NULL,
      \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
      \`failed_login_count\` INT NOT NULL DEFAULT 0,
      \`locked_until\` DATETIME NULL DEFAULT NULL,
      \`last_login_at\` DATETIME NULL DEFAULT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT \`fk_users_role\` FOREIGN KEY (\`role_id\`) REFERENCES \`roles\`(\`id\`) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`sessions\` (
      \`id\` CHAR(64) PRIMARY KEY,
      \`user_id\` INT NOT NULL,
      \`portal\` VARCHAR(16) NOT NULL DEFAULT 'user',
      \`ip_address\` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
      \`user_agent\` VARCHAR(255) NOT NULL DEFAULT '',
      \`expires_at\` DATETIME NOT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_sessions_user_exp\` (\`user_id\`, \`expires_at\`),
      CONSTRAINT \`fk_sessions_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`password_reset_tokens\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`user_id\` INT NOT NULL,
      \`token_hash\` CHAR(64) NOT NULL UNIQUE,
      \`expires_at\` DATETIME NOT NULL,
      \`used_at\` DATETIME NULL DEFAULT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_reset_user_exp\` (\`user_id\`, \`expires_at\`),
      CONSTRAINT \`fk_reset_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`login_attempts\` (
      \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
      \`identifier\` VARCHAR(160) NOT NULL,
      \`portal\` VARCHAR(16) NOT NULL DEFAULT 'user',
      \`ip_address\` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
      \`is_success\` TINYINT(1) NOT NULL DEFAULT 0,
      \`attempted_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_attempts_ip_portal_time\` (\`ip_address\`, \`portal\`, \`attempted_at\`),
      INDEX \`idx_attempts_ident_time\` (\`identifier\`, \`attempted_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`activity_logs\` (
      \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
      \`user_id\` INT NULL DEFAULT NULL,
      \`actor_name\` VARCHAR(120) NOT NULL DEFAULT 'Sistem',
      \`actor_role\` VARCHAR(32) NOT NULL DEFAULT 'guest',
      \`action\` VARCHAR(64) NOT NULL,
      \`entity_type\` VARCHAR(48) NOT NULL DEFAULT 'system',
      \`entity_id\` VARCHAR(64) NOT NULL DEFAULT '',
      \`summary\` VARCHAR(255) NOT NULL,
      \`metadata_json\` JSON NULL,
      \`ip_address\` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX \`idx_logs_time_action\` (\`created_at\`, \`action\`),
      CONSTRAINT \`fk_logs_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`site_settings\` (
      \`setting_key\` VARCHAR(64) PRIMARY KEY,
      \`setting_value\` TEXT NOT NULL,
      \`updated_by\` INT NULL DEFAULT NULL,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT \`fk_settings_user\` FOREIGN KEY (\`updated_by\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`criteria\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`code\` VARCHAR(32) NOT NULL UNIQUE,
      \`name\` VARCHAR(255) NOT NULL,
      \`type\` ENUM('Cost', 'Benefit') NOT NULL,
      \`weight\` DOUBLE NOT NULL,
      \`description\` TEXT NOT NULL,
      \`is_core\` TINYINT(1) NOT NULL DEFAULT 0,
      \`sort_order\` INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`assumptions\` (
      \`id\` INT PRIMARY KEY,
      \`users\` INT NOT NULL DEFAULT 25,
      \`kurs\` DOUBLE NOT NULL DEFAULT 18379,
      \`min_reviews\` INT NOT NULL DEFAULT 50,
      \`sens_target_code\` VARCHAR(32) NOT NULL DEFAULT 'C1',
      \`sens_weight_up\` DOUBLE NOT NULL DEFAULT 150,
      \`sens_weight_down\` DOUBLE NOT NULL DEFAULT 50
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`alternatives\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`code\` VARCHAR(32) NOT NULL UNIQUE,
      \`name\` VARCHAR(255) NOT NULL,
      \`price_per_user\` DOUBLE NOT NULL DEFAULT 0,
      \`platform_fee_monthly\` DOUBLE NOT NULL DEFAULT 0,
      \`fixed_fee_yearly\` DOUBLE NOT NULL DEFAULT 0,
      \`impl_min_months\` DOUBLE NOT NULL DEFAULT 1,
      \`impl_max_months\` DOUBLE NOT NULL DEFAULT 3,
      \`company_size_index\` INT NOT NULL DEFAULT 2,
      \`ease_of_use\` DOUBLE NOT NULL DEFAULT 4,
      \`customer_service\` DOUBLE NOT NULL DEFAULT 4,
      \`review_count\` INT NOT NULL DEFAULT 50,
      \`notes\` TEXT NOT NULL,
      \`capterra_url\` TEXT NOT NULL,
      \`pricing_url\` TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`alternative_scores\` (
      \`alternative_id\` INT NOT NULL,
      \`criterion_id\` INT NOT NULL,
      \`value\` DOUBLE NOT NULL DEFAULT 0,
      PRIMARY KEY (\`alternative_id\`, \`criterion_id\`),
      CONSTRAINT \`fk_alt_score_alt\` FOREIGN KEY (\`alternative_id\`) REFERENCES \`alternatives\`(\`id\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_alt_score_crit\` FOREIGN KEY (\`criterion_id\`) REFERENCES \`criteria\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Safe migrations for existing 4-table XAMPP databases
  if (!(await columnExists(pool, cfg.database, 'criteria', 'is_core'))) {
    await pool.execute(`ALTER TABLE \`criteria\` ADD COLUMN \`is_core\` TINYINT(1) NOT NULL DEFAULT 0 AFTER \`description\``);
    await pool.execute(`UPDATE \`criteria\` SET \`is_core\` = 1 WHERE \`code\` IN ('C1','C2','C3','C4','C5')`);
  }
  if (!(await columnExists(pool, cfg.database, 'assumptions', 'sens_target_code'))) {
    await pool.execute(`ALTER TABLE \`assumptions\` ADD COLUMN \`sens_target_code\` VARCHAR(32) NOT NULL DEFAULT 'C1'`);
  }
  if (!(await columnExists(pool, cfg.database, 'assumptions', 'sens_weight_up'))) {
    await pool.execute(`ALTER TABLE \`assumptions\` ADD COLUMN \`sens_weight_up\` DOUBLE NOT NULL DEFAULT 150`);
  }
  if (!(await columnExists(pool, cfg.database, 'assumptions', 'sens_weight_down'))) {
    await pool.execute(`ALTER TABLE \`assumptions\` ADD COLUMN \`sens_weight_down\` DOUBLE NOT NULL DEFAULT 50`);
  }
  if (!(await columnExists(pool, cfg.database, 'activity_logs', 'actor_name'))) {
    await pool.execute(`ALTER TABLE \`activity_logs\` ADD COLUMN \`actor_name\` VARCHAR(120) NOT NULL DEFAULT 'Sistem' AFTER \`user_id\``);
  }

  // Seed roles
  for (const r of SEED_ROLES) {
    await pool.execute(
      `INSERT IGNORE INTO \`roles\` (\`slug\`, \`name\`, \`permissions_json\`) VALUES (?, ?, ?)`,
      [r.slug, r.name, JSON.stringify(r.permissions)],
    );
  }

  // Seed default site settings
  for (const [key, val] of Object.entries(SEED_SETTINGS)) {
    await pool.execute(
      `INSERT IGNORE INTO \`site_settings\` (\`setting_key\`, \`setting_value\`) VALUES (?, ?)`,
      [key, val],
    );
  }

  // Seed assumptions if empty
  await pool.execute(
    `INSERT IGNORE INTO \`assumptions\` (\`id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      SEED_ASSUMPTIONS.id,
      SEED_ASSUMPTIONS.users,
      SEED_ASSUMPTIONS.kurs,
      SEED_ASSUMPTIONS.minReviews,
      SEED_ASSUMPTIONS.sensTargetCode,
      SEED_ASSUMPTIONS.sensWeightUp,
      SEED_ASSUMPTIONS.sensWeightDown,
    ],
  );

  // Seed criteria if empty
  const [critCount] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM \`criteria\``);
  if (Number(critCount[0]?.cnt ?? 0) === 0) {
    for (const c of SEED_CRITERIA) {
      await pool.execute(
        `INSERT INTO \`criteria\` (\`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [c.code, c.name, c.type, c.weight, c.description, c.isCore ? 1 : 0, c.sortOrder],
      );
    }
  } else {
    await pool.execute(`UPDATE \`criteria\` SET \`is_core\` = 1 WHERE \`code\` IN ('C1','C2','C3','C4','C5')`);
  }

  // Seed 15 alternatives if empty
  const [altCount] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM \`alternatives\``);
  if (Number(altCount[0]?.cnt ?? 0) === 0) {
    for (const a of SEED_ALTERNATIVES) {
      await pool.execute(
        `INSERT INTO \`alternatives\` (\`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a.code,
          a.name,
          a.pricePerUser,
          a.platformFeeMonthly,
          a.fixedFeeYearly,
          a.implMinMonths,
          a.implMaxMonths,
          a.companySizeIndex,
          a.easeOfUse,
          a.customerService,
          a.reviewCount,
          a.notes,
          a.capterraUrl,
          a.pricingUrl,
        ],
      );
    }
  }

  // Seed 3 demo accounts if users table is empty
  const [userCount] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM \`users\``);
  if (Number(userCount[0]?.cnt ?? 0) === 0) {
    const [roleRows] = await pool.execute<RowDataPacket[]>(`SELECT \`id\`, \`slug\` FROM \`roles\``);
    const roleIdBySlug = new Map(roleRows.map((r) => [String(r.slug), Number(r.id)]));

    for (const u of SEED_USERS) {
      const roleId = roleIdBySlug.get(u.role);
      if (!roleId) continue;
      const pwHash = await hashPassword(u.password);
      await pool.execute(
        `INSERT IGNORE INTO \`users\` (\`role_id\`, \`full_name\`, \`username\`, \`email\`, \`password_hash\`, \`is_active\`) VALUES (?, ?, ?, ?, ?, 1)`,
        [roleId, u.fullName, u.username, u.email, pwHash],
      );
    }
  }
}

export async function ensureDatabaseReady(): Promise<Pool> {
  if (!globalThis.__spkDbInitPromise) {
    globalThis.__spkDbInitPromise = initializeDatabase().catch((err) => {
      globalThis.__spkDbInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__spkDbInitPromise;
  return getPool();
}

export async function getSpkData(): Promise<{
  alternatives: Alternative[];
  criteria: Criterion[];
  assumptions: Assumptions;
}> {
  const pool = await ensureDatabaseReady();

  const [critRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\` FROM \`criteria\` ORDER BY \`sort_order\` ASC, \`id\` ASC`,
  );
  const criteria: Criterion[] = critRows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    type: r.type === 'Cost' ? 'Cost' : 'Benefit',
    weight: Number(r.weight),
    description: String(r.description ?? ''),
    isCore: Boolean(r.is_core),
    sortOrder: Number(r.sort_order ?? 0),
  }));

  const [assumpRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\` FROM \`assumptions\` WHERE \`id\` = 1 LIMIT 1`,
  );
  const aRow = assumpRows[0];
  const assumptions: Assumptions = aRow
    ? {
        id: Number(aRow.id),
        users: Number(aRow.users),
        kurs: Number(aRow.kurs),
        minReviews: Number(aRow.min_reviews),
        sensTargetCode: String(aRow.sens_target_code || 'C1'),
        sensWeightUp: Number(aRow.sens_weight_up ?? 150),
        sensWeightDown: Number(aRow.sens_weight_down ?? 50),
      }
    : { ...SEED_ASSUMPTIONS };

  const [altRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\` FROM \`alternatives\` ORDER BY \`id\` ASC`,
  );

  const [scoreRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`alternative_id\`, \`criterion_id\`, \`value\` FROM \`alternative_scores\``,
  );
  const scoresByAlt = new Map<number, Record<number, number>>();
  for (const s of scoreRows) {
    const altId = Number(s.alternative_id);
    const critId = Number(s.criterion_id);
    const cur = scoresByAlt.get(altId) || {};
    cur[critId] = Number(s.value);
    scoresByAlt.set(altId, cur);
  }

  const alternatives: Alternative[] = altRows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    pricePerUser: Number(r.price_per_user),
    platformFeeMonthly: Number(r.platform_fee_monthly),
    fixedFeeYearly: Number(r.fixed_fee_yearly),
    implMinMonths: Number(r.impl_min_months),
    implMaxMonths: Number(r.impl_max_months),
    companySizeIndex: Number(r.company_size_index),
    easeOfUse: Number(r.ease_of_use),
    customerService: Number(r.customer_service),
    reviewCount: Number(r.review_count),
    notes: String(r.notes ?? ''),
    capterraUrl: String(r.capterra_url ?? ''),
    pricingUrl: String(r.pricing_url ?? ''),
    extraScores: scoresByAlt.get(Number(r.id)) || {},
  }));

  return { alternatives, criteria, assumptions };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`setting_key\`, \`setting_value\` FROM \`site_settings\``,
  );
  const map = new Map<string, string>(
    rows.map((r) => [String(r.setting_key), String(r.setting_value)]),
  );
  const get = (k: string) => map.get(k) ?? SEED_SETTINGS[k] ?? '';
  return {
    appTitle: get('app_title'),
    caseStudy: get('case_study'),
    academicFooter: get('academic_footer'),
    publicRegisterEnabled: get('public_register_enabled') !== 'false',
    userLoginMaxAttempts: Math.max(1, Number(get('user_login_max_attempts')) || 5),
    adminLoginMaxAttempts: Math.max(1, Number(get('admin_login_max_attempts')) || 3),
    lockoutMinutes: Math.max(1, Number(get('lockout_minutes')) || 15),
  };
}

export async function resetSpkDatasetOnly(): Promise<void> {
  const pool = await ensureDatabaseReady();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(`DELETE FROM \`alternative_scores\``);
    await conn.execute(`DELETE FROM \`alternatives\``);
    await conn.execute(`DELETE FROM \`criteria\``);
    await conn.execute(`ALTER TABLE \`alternatives\` AUTO_INCREMENT = 1`);
    await conn.execute(`ALTER TABLE \`criteria\` AUTO_INCREMENT = 1`);

    await conn.execute(
      `INSERT INTO \`assumptions\` (\`id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE \`users\` = VALUES(\`users\`), \`kurs\` = VALUES(\`kurs\`), \`min_reviews\` = VALUES(\`min_reviews\`), \`sens_target_code\` = VALUES(\`sens_target_code\`), \`sens_weight_up\` = VALUES(\`sens_weight_up\`), \`sens_weight_down\` = VALUES(\`sens_weight_down\`)`,
      [
        SEED_ASSUMPTIONS.id,
        SEED_ASSUMPTIONS.users,
        SEED_ASSUMPTIONS.kurs,
        SEED_ASSUMPTIONS.minReviews,
        SEED_ASSUMPTIONS.sensTargetCode,
        SEED_ASSUMPTIONS.sensWeightUp,
        SEED_ASSUMPTIONS.sensWeightDown,
      ],
    );

    for (const c of SEED_CRITERIA) {
      await conn.execute(
        `INSERT INTO \`criteria\` (\`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [c.code, c.name, c.type, c.weight, c.description, c.isCore ? 1 : 0, c.sortOrder],
      );
    }

    for (const a of SEED_ALTERNATIVES) {
      await conn.execute(
        `INSERT INTO \`alternatives\` (\`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a.code,
          a.name,
          a.pricePerUser,
          a.platformFeeMonthly,
          a.fixedFeeYearly,
          a.implMinMonths,
          a.implMaxMonths,
          a.companySizeIndex,
          a.easeOfUse,
          a.customerService,
          a.reviewCount,
          a.notes,
          a.capterraUrl,
          a.pricingUrl,
        ],
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; database: string; error?: string }> {
  const cfg = getDbConfig();
  try {
    const pool = await ensureDatabaseReady();
    await pool.execute(`SELECT 1`);
    return { ok: true, database: cfg.database };
  } catch (err) {
    return {
      ok: false,
      database: cfg.database,
      error: err instanceof Error ? err.message : 'Gagal terhubung ke MySQL.',
    };
  }
}
