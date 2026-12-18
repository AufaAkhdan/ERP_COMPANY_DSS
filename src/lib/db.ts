import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { hashPassword } from './crypto';
import {
  SEED_ALTERNATIVES,
  SEED_ASSUMPTIONS,
  SEED_CRITERIA,
  SEED_PERIOD,
  SEED_ROLES,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed-data';
import { computeSmart } from './smart-engine';
import type {
  Alternative,
  Assumptions,
  Criterion,
  EvaluationPeriod,
  PeriodStatus,
  PeriodSummary,
  SiteSettings,
} from './types';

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

function dateToYmd(value: unknown): string {
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '2026-10-01';
}

function mapPeriodRow(r: RowDataPacket): EvaluationPeriod {
  const rawStatus = String(r.status);
  const status: PeriodStatus =
    rawStatus === 'active' || rawStatus === 'closed' ? rawStatus : 'draft';
  return {
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    startDate: dateToYmd(r.start_date),
    endDate: dateToYmd(r.end_date),
    status,
    notes: String(r.notes ?? ''),
    createdByName: String(r.created_by_name ?? 'Sistem'),
    updatedByName: r.updated_by_name ? String(r.updated_by_name) : null,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

async function columnExists(pool: Pool, dbName: string, table: string, column: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1 AS ok FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [dbName, table, column],
  );
  return rows.length > 0;
}

async function indexExists(pool: Pool, dbName: string, table: string, indexName: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1 AS ok FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [dbName, table, indexName],
  );
  return rows.length > 0;
}

async function constraintExists(pool: Pool, dbName: string, table: string, constraintName: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1 AS ok FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? LIMIT 1`,
    [dbName, table, constraintName],
  );
  return rows.length > 0;
}

async function dropSingleColumnUniqueIndex(pool: Pool, dbName: string, table: string, column: string): Promise<void> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`INDEX_NAME\` AS idx_name, GROUP_CONCAT(\`COLUMN_NAME\` ORDER BY \`SEQ_IN_INDEX\`) AS cols
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND NON_UNIQUE = 0 AND INDEX_NAME != 'PRIMARY'
     GROUP BY \`INDEX_NAME\``,
    [dbName, table],
  );
  for (const row of rows) {
    if (String(row.cols) === column) {
      const idx = String(row.idx_name).replace(/`/g, '');
      await pool.execute(`ALTER TABLE \`${table}\` DROP INDEX \`${idx}\``);
    }
  }
}

async function seedDefaultPeriodDataset(conn: PoolConnection | Pool, periodId: number): Promise<void> {
  await conn.execute(
    `INSERT INTO \`assumptions\` (\`period_id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       \`users\` = VALUES(\`users\`),
       \`kurs\` = VALUES(\`kurs\`),
       \`min_reviews\` = VALUES(\`min_reviews\`),
       \`sens_target_code\` = VALUES(\`sens_target_code\`),
       \`sens_weight_up\` = VALUES(\`sens_weight_up\`),
       \`sens_weight_down\` = VALUES(\`sens_weight_down\`)`,
    [
      periodId,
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
      `INSERT INTO \`criteria\` (\`period_id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [periodId, c.code, c.name, c.type, c.weight, c.description, c.isCore ? 1 : 0, c.sortOrder],
    );
  }

  for (const a of SEED_ALTERNATIVES) {
    await conn.execute(
      `INSERT INTO \`alternatives\` (\`period_id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        periodId,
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

async function initializeDatabase(): Promise<void> {
  const cfg = getDbConfig();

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

  // 1. Auth, RBAC, Settings, Audit tables (7)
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
      \`avatar_url\` VARCHAR(255) NULL DEFAULT NULL,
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

  // 2. Evaluation Periods + SPK Domain tables (5)
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`evaluation_periods\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`code\` VARCHAR(32) NOT NULL UNIQUE,
      \`name\` VARCHAR(160) NOT NULL,
      \`start_date\` DATE NOT NULL,
      \`end_date\` DATE NOT NULL,
      \`status\` ENUM('active', 'draft', 'closed') NOT NULL DEFAULT 'draft',
      \`notes\` TEXT NOT NULL,
      \`created_by\` INT NULL DEFAULT NULL,
      \`created_by_name\` VARCHAR(120) NOT NULL DEFAULT 'Sistem',
      \`updated_by_name\` VARCHAR(120) NULL DEFAULT NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX \`idx_periods_status\` (\`status\`),
      CONSTRAINT \`fk_periods_creator\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`criteria\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`period_id\` INT NOT NULL,
      \`code\` VARCHAR(32) NOT NULL,
      \`name\` VARCHAR(255) NOT NULL,
      \`type\` ENUM('Cost', 'Benefit') NOT NULL,
      \`weight\` DOUBLE NOT NULL,
      \`description\` TEXT NOT NULL,
      \`is_core\` TINYINT(1) NOT NULL DEFAULT 0,
      \`sort_order\` INT NOT NULL DEFAULT 0,
      UNIQUE KEY \`uq_criteria_period_code\` (\`period_id\`, \`code\`),
      CONSTRAINT \`fk_criteria_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`assumptions\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`period_id\` INT NOT NULL,
      \`users\` INT NOT NULL DEFAULT 25,
      \`kurs\` DOUBLE NOT NULL DEFAULT 18379,
      \`min_reviews\` INT NOT NULL DEFAULT 50,
      \`sens_target_code\` VARCHAR(32) NOT NULL DEFAULT 'C1',
      \`sens_weight_up\` DOUBLE NOT NULL DEFAULT 150,
      \`sens_weight_down\` DOUBLE NOT NULL DEFAULT 50,
      UNIQUE KEY \`uq_assumptions_period\` (\`period_id\`),
      CONSTRAINT \`fk_assumptions_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS \`alternatives\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`period_id\` INT NOT NULL,
      \`code\` VARCHAR(32) NOT NULL,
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
      \`pricing_url\` TEXT NOT NULL,
      UNIQUE KEY \`uq_alternatives_period_code\` (\`period_id\`, \`code\`),
      CONSTRAINT \`fk_alternatives_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE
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

  // 3. Safe incremental column migrations for pre-existing XAMPP databases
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
  if (!(await columnExists(pool, cfg.database, 'users', 'avatar_url'))) {
    await pool.execute(`ALTER TABLE \`users\` ADD COLUMN \`avatar_url\` VARCHAR(255) NULL DEFAULT NULL AFTER \`email\``);
  }

  // 4. Seed & merge roles (Super Admin + Admin -> Admin)
  for (const r of SEED_ROLES) {
    await pool.execute(
      `INSERT INTO \`roles\` (\`slug\`, \`name\`, \`permissions_json\`) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`permissions_json\` = VALUES(\`permissions_json\`)`,
      [r.slug, r.name, JSON.stringify(r.permissions)],
    );
  }

  const [roleRowsAll] = await pool.execute<RowDataPacket[]>(`SELECT \`id\`, \`slug\` FROM \`roles\``);
  const roleMap = new Map(roleRowsAll.map((r) => [String(r.slug), Number(r.id)]));
  const adminRoleId = roleMap.get('admin');
  const superAdminRoleId = roleMap.get('super_admin');
  if (adminRoleId && superAdminRoleId) {
    await pool.execute(`UPDATE \`users\` SET \`role_id\` = ? WHERE \`role_id\` = ?`, [
      adminRoleId,
      superAdminRoleId,
    ]);
    await pool.execute(`DELETE FROM \`roles\` WHERE \`id\` = ?`, [superAdminRoleId]);
  }

  // 5. Seed default site settings
  for (const [key, val] of Object.entries(SEED_SETTINGS)) {
    await pool.execute(
      `INSERT IGNORE INTO \`site_settings\` (\`setting_key\`, \`setting_value\`) VALUES (?, ?)`,
      [key, val],
    );
  }

  // 6. Ensure default active evaluation period exists
  const [periodCountRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`evaluation_periods\``,
  );
  if (Number(periodCountRows[0]?.cnt ?? 0) === 0) {
    await pool.execute(
      `INSERT INTO \`evaluation_periods\` (\`code\`, \`name\`, \`start_date\`, \`end_date\`, \`status\`, \`notes\`, \`created_by_name\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        SEED_PERIOD.code,
        SEED_PERIOD.name,
        SEED_PERIOD.startDate,
        SEED_PERIOD.endDate,
        SEED_PERIOD.status,
        SEED_PERIOD.notes,
        SEED_PERIOD.createdByName,
      ],
    );
  }

  const [activePeriodRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\` FROM \`evaluation_periods\` WHERE \`status\` = 'active' ORDER BY \`id\` ASC LIMIT 1`,
  );
  let defaultPeriodId = Number(activePeriodRows[0]?.id ?? 0);
  if (!defaultPeriodId) {
    const [firstPeriodRows] = await pool.execute<RowDataPacket[]>(
      `SELECT \`id\` FROM \`evaluation_periods\` ORDER BY \`start_date\` DESC, \`id\` DESC LIMIT 1`,
    );
    defaultPeriodId = Number(firstPeriodRows[0]?.id ?? 1);
    await pool.execute(`UPDATE \`evaluation_periods\` SET \`status\` = 'active' WHERE \`id\` = ?`, [
      defaultPeriodId,
    ]);
  }

  // 7. Safe migration of existing single-period tables to multi-period (period_id)
  if (!(await columnExists(pool, cfg.database, 'assumptions', 'period_id'))) {
    await pool.execute(`ALTER TABLE \`assumptions\` MODIFY COLUMN \`id\` INT NOT NULL AUTO_INCREMENT`);
    await pool.execute(`ALTER TABLE \`assumptions\` ADD COLUMN \`period_id\` INT NULL AFTER \`id\``);
    await pool.execute(`UPDATE \`assumptions\` SET \`period_id\` = ? WHERE \`period_id\` IS NULL`, [
      defaultPeriodId,
    ]);
    await pool.execute(`ALTER TABLE \`assumptions\` MODIFY COLUMN \`period_id\` INT NOT NULL`);
  }
  if (!(await indexExists(pool, cfg.database, 'assumptions', 'uq_assumptions_period'))) {
    await pool.execute(`ALTER TABLE \`assumptions\` ADD UNIQUE KEY \`uq_assumptions_period\` (\`period_id\`)`);
  }
  if (!(await constraintExists(pool, cfg.database, 'assumptions', 'fk_assumptions_period'))) {
    await pool.execute(
      `ALTER TABLE \`assumptions\` ADD CONSTRAINT \`fk_assumptions_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE`,
    );
  }

  if (!(await columnExists(pool, cfg.database, 'criteria', 'period_id'))) {
    await pool.execute(`ALTER TABLE \`criteria\` ADD COLUMN \`period_id\` INT NULL AFTER \`id\``);
    await pool.execute(`UPDATE \`criteria\` SET \`period_id\` = ? WHERE \`period_id\` IS NULL`, [
      defaultPeriodId,
    ]);
    await pool.execute(`ALTER TABLE \`criteria\` MODIFY COLUMN \`period_id\` INT NOT NULL`);
  }
  await dropSingleColumnUniqueIndex(pool, cfg.database, 'criteria', 'code');
  if (!(await indexExists(pool, cfg.database, 'criteria', 'uq_criteria_period_code'))) {
    await pool.execute(`ALTER TABLE \`criteria\` ADD UNIQUE KEY \`uq_criteria_period_code\` (\`period_id\`, \`code\`)`);
  }
  if (!(await constraintExists(pool, cfg.database, 'criteria', 'fk_criteria_period'))) {
    await pool.execute(
      `ALTER TABLE \`criteria\` ADD CONSTRAINT \`fk_criteria_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE`,
    );
  }

  if (!(await columnExists(pool, cfg.database, 'alternatives', 'period_id'))) {
    await pool.execute(`ALTER TABLE \`alternatives\` ADD COLUMN \`period_id\` INT NULL AFTER \`id\``);
    await pool.execute(`UPDATE \`alternatives\` SET \`period_id\` = ? WHERE \`period_id\` IS NULL`, [
      defaultPeriodId,
    ]);
    await pool.execute(`ALTER TABLE \`alternatives\` MODIFY COLUMN \`period_id\` INT NOT NULL`);
  }
  await dropSingleColumnUniqueIndex(pool, cfg.database, 'alternatives', 'code');
  if (!(await indexExists(pool, cfg.database, 'alternatives', 'uq_alternatives_period_code'))) {
    await pool.execute(
      `ALTER TABLE \`alternatives\` ADD UNIQUE KEY \`uq_alternatives_period_code\` (\`period_id\`, \`code\`)`,
    );
  }
  if (!(await constraintExists(pool, cfg.database, 'alternatives', 'fk_alternatives_period'))) {
    await pool.execute(
      `ALTER TABLE \`alternatives\` ADD CONSTRAINT \`fk_alternatives_period\` FOREIGN KEY (\`period_id\`) REFERENCES \`evaluation_periods\`(\`id\`) ON DELETE CASCADE`,
    );
  }

  // 8. Seed dataset for default active period if empty
  const [assumpCount] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`assumptions\` WHERE \`period_id\` = ?`,
    [defaultPeriodId],
  );
  if (Number(assumpCount[0]?.cnt ?? 0) === 0) {
    await pool.execute(
      `INSERT INTO \`assumptions\` (\`period_id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        defaultPeriodId,
        SEED_ASSUMPTIONS.users,
        SEED_ASSUMPTIONS.kurs,
        SEED_ASSUMPTIONS.minReviews,
        SEED_ASSUMPTIONS.sensTargetCode,
        SEED_ASSUMPTIONS.sensWeightUp,
        SEED_ASSUMPTIONS.sensWeightDown,
      ],
    );
  }

  const [critCount] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`criteria\` WHERE \`period_id\` = ?`,
    [defaultPeriodId],
  );
  if (Number(critCount[0]?.cnt ?? 0) === 0) {
    for (const c of SEED_CRITERIA) {
      await pool.execute(
        `INSERT INTO \`criteria\` (\`period_id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [defaultPeriodId, c.code, c.name, c.type, c.weight, c.description, c.isCore ? 1 : 0, c.sortOrder],
      );
    }
  } else {
    await pool.execute(`UPDATE \`criteria\` SET \`is_core\` = 1 WHERE \`code\` IN ('C1','C2','C3','C4','C5')`);
  }

  const [altCount] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM \`alternatives\` WHERE \`period_id\` = ?`,
    [defaultPeriodId],
  );
  if (Number(altCount[0]?.cnt ?? 0) === 0) {
    for (const a of SEED_ALTERNATIVES) {
      await pool.execute(
        `INSERT INTO \`alternatives\` (\`period_id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          defaultPeriodId,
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

  // 9. Seed demo accounts if users table is empty
  const [userCount] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM \`users\``);
  if (Number(userCount[0]?.cnt ?? 0) === 0) {
    const [roleRows] = await pool.execute<RowDataPacket[]>(`SELECT \`id\`, \`slug\` FROM \`roles\``);
    const roleIdBySlug = new Map(roleRows.map((r) => [String(r.slug), Number(r.id)]));

    for (const u of SEED_USERS) {
      const roleId = roleIdBySlug.get(u.role);
      if (!roleId) continue;
      const pwHash = await hashPassword(u.password);
      await pool.execute(
        `INSERT IGNORE INTO \`users\` (\`role_id\`, \`full_name\`, \`username\`, \`email\`, \`avatar_url\`, \`password_hash\`, \`is_active\`) VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [roleId, u.fullName, u.username, u.email, u.avatarUrl, pwHash],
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

export async function listPeriods(): Promise<EvaluationPeriod[]> {
  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`code\`, \`name\`, \`start_date\`, \`end_date\`, \`status\`, \`notes\`,
            \`created_by_name\`, \`updated_by_name\`, \`created_at\`, \`updated_at\`
     FROM \`evaluation_periods\`
     ORDER BY FIELD(\`status\`, 'active', 'draft', 'closed'), \`start_date\` DESC, \`id\` DESC`,
  );
  return rows.map(mapPeriodRow);
}

export async function getPeriodById(periodId: number): Promise<EvaluationPeriod | null> {
  const pool = await ensureDatabaseReady();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`code\`, \`name\`, \`start_date\`, \`end_date\`, \`status\`, \`notes\`,
            \`created_by_name\`, \`updated_by_name\`, \`created_at\`, \`updated_at\`
     FROM \`evaluation_periods\`
     WHERE \`id\` = ?
     LIMIT 1`,
    [periodId],
  );
  return rows[0] ? mapPeriodRow(rows[0]) : null;
}

export async function getActivePeriod(): Promise<EvaluationPeriod> {
  const periods = await listPeriods();
  const active = periods.find((p) => p.status === 'active') || periods[0];
  if (!active) {
    throw new Error('Tidak ada periode evaluasi yang tersedia.');
  }
  return active;
}

export async function getSpkData(periodId?: number): Promise<{
  period: EvaluationPeriod;
  alternatives: Alternative[];
  criteria: Criterion[];
  assumptions: Assumptions;
}> {
  const pool = await ensureDatabaseReady();
  const period = (periodId ? await getPeriodById(periodId) : null) || (await getActivePeriod());
  const pid = period.id;

  const [critRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`period_id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`
     FROM \`criteria\`
     WHERE \`period_id\` = ?
     ORDER BY \`sort_order\` ASC, \`id\` ASC`,
    [pid],
  );
  const criteria: Criterion[] = critRows.map((r) => ({
    id: Number(r.id),
    periodId: Number(r.period_id),
    code: String(r.code),
    name: String(r.name),
    type: r.type === 'Cost' ? 'Cost' : 'Benefit',
    weight: Number(r.weight),
    description: String(r.description ?? ''),
    isCore: Boolean(r.is_core),
    sortOrder: Number(r.sort_order ?? 0),
  }));

  const [assumpRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`period_id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`
     FROM \`assumptions\`
     WHERE \`period_id\` = ?
     LIMIT 1`,
    [pid],
  );
  const aRow = assumpRows[0];
  const assumptions: Assumptions = aRow
    ? {
        id: Number(aRow.id),
        periodId: Number(aRow.period_id),
        users: Number(aRow.users),
        kurs: Number(aRow.kurs),
        minReviews: Number(aRow.min_reviews),
        sensTargetCode: String(aRow.sens_target_code || 'C1'),
        sensWeightUp: Number(aRow.sens_weight_up ?? 150),
        sensWeightDown: Number(aRow.sens_weight_down ?? 50),
      }
    : { ...SEED_ASSUMPTIONS, periodId: pid };

  const [altRows] = await pool.execute<RowDataPacket[]>(
    `SELECT \`id\`, \`period_id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`
     FROM \`alternatives\`
     WHERE \`period_id\` = ?
     ORDER BY \`id\` ASC`,
    [pid],
  );

  const [scoreRows] = await pool.execute<RowDataPacket[]>(
    `SELECT s.\`alternative_id\`, s.\`criterion_id\`, s.\`value\`
     FROM \`alternative_scores\` s
     INNER JOIN \`alternatives\` a ON a.\`id\` = s.\`alternative_id\`
     WHERE a.\`period_id\` = ?`,
    [pid],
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
    periodId: Number(r.period_id),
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

  return { period, alternatives, criteria, assumptions };
}

export async function listPeriodSummaries(): Promise<PeriodSummary[]> {
  const periods = await listPeriods();
  const summaries = await Promise.all(
    periods.map(async (p) => {
      const spk = await getSpkData(p.id);
      const smart = computeSmart(spk.alternatives, spk.criteria, spk.assumptions);
      const top = smart.sorted[0] ?? null;
      return {
        ...p,
        alternativesCount: spk.alternatives.length,
        criteriaCount: spk.criteria.length,
        kurs: spk.assumptions.kurs,
        usersCount: spk.assumptions.users,
        winnerCode: top?.alternative.code ?? null,
        winnerName: top?.alternative.name ?? null,
        winnerScore: top ? top.score : null,
      };
    }),
  );
  return summaries;
}

export async function createEvaluationPeriod(input: {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  notes: string;
  seedSource: 'clone' | 'default';
  actorUserId: number;
  actorName: string;
}): Promise<number> {
  const pool = await ensureDatabaseReady();
  const sourcePeriod = await getActivePeriod();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    if (input.status === 'active') {
      await conn.execute(
        `UPDATE \`evaluation_periods\` SET \`status\` = 'closed', \`updated_by_name\` = ? WHERE \`status\` = 'active'`,
        [input.actorName],
      );
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO \`evaluation_periods\`
       (\`code\`, \`name\`, \`start_date\`, \`end_date\`, \`status\`, \`notes\`, \`created_by\`, \`created_by_name\`, \`updated_by_name\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.code,
        input.name,
        input.startDate,
        input.endDate,
        input.status,
        input.notes,
        input.actorUserId,
        input.actorName,
        input.actorName,
      ],
    );
    const newPeriodId = res.insertId;

    if (input.seedSource === 'clone' && sourcePeriod) {
      const [aRows] = await conn.execute<RowDataPacket[]>(
        `SELECT \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`
         FROM \`assumptions\` WHERE \`period_id\` = ? LIMIT 1`,
        [sourcePeriod.id],
      );
      const a = aRows[0];
      await conn.execute(
        `INSERT INTO \`assumptions\` (\`period_id\`, \`users\`, \`kurs\`, \`min_reviews\`, \`sens_target_code\`, \`sens_weight_up\`, \`sens_weight_down\`)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          newPeriodId,
          Number(a?.users ?? SEED_ASSUMPTIONS.users),
          Number(a?.kurs ?? SEED_ASSUMPTIONS.kurs),
          Number(a?.min_reviews ?? SEED_ASSUMPTIONS.minReviews),
          String(a?.sens_target_code ?? SEED_ASSUMPTIONS.sensTargetCode),
          Number(a?.sens_weight_up ?? SEED_ASSUMPTIONS.sensWeightUp),
          Number(a?.sens_weight_down ?? SEED_ASSUMPTIONS.sensWeightDown),
        ],
      );

      const [srcCriteria] = await conn.execute<RowDataPacket[]>(
        `SELECT \`id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`
         FROM \`criteria\` WHERE \`period_id\` = ? ORDER BY \`sort_order\` ASC, \`id\` ASC`,
        [sourcePeriod.id],
      );
      const critIdMap = new Map<number, number>();
      for (const c of srcCriteria) {
        const [cRes] = await conn.execute<ResultSetHeader>(
          `INSERT INTO \`criteria\` (\`period_id\`, \`code\`, \`name\`, \`type\`, \`weight\`, \`description\`, \`is_core\`, \`sort_order\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [newPeriodId, c.code, c.name, c.type, c.weight, c.description, c.is_core, c.sort_order],
        );
        critIdMap.set(Number(c.id), cRes.insertId);
      }

      const [srcAlts] = await conn.execute<RowDataPacket[]>(
        `SELECT \`id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`
         FROM \`alternatives\` WHERE \`period_id\` = ? ORDER BY \`id\` ASC`,
        [sourcePeriod.id],
      );
      const altIdMap = new Map<number, number>();
      for (const alt of srcAlts) {
        const [altRes] = await conn.execute<ResultSetHeader>(
          `INSERT INTO \`alternatives\` (\`period_id\`, \`code\`, \`name\`, \`price_per_user\`, \`platform_fee_monthly\`, \`fixed_fee_yearly\`, \`impl_min_months\`, \`impl_max_months\`, \`company_size_index\`, \`ease_of_use\`, \`customer_service\`, \`review_count\`, \`notes\`, \`capterra_url\`, \`pricing_url\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newPeriodId,
            alt.code,
            alt.name,
            alt.price_per_user,
            alt.platform_fee_monthly,
            alt.fixed_fee_yearly,
            alt.impl_min_months,
            alt.impl_max_months,
            alt.company_size_index,
            alt.ease_of_use,
            alt.customer_service,
            alt.review_count,
            alt.notes,
            alt.capterra_url,
            alt.pricing_url,
          ],
        );
        altIdMap.set(Number(alt.id), altRes.insertId);
      }

      const [srcScores] = await conn.execute<RowDataPacket[]>(
        `SELECT s.\`alternative_id\`, s.\`criterion_id\`, s.\`value\`
         FROM \`alternative_scores\` s
         INNER JOIN \`alternatives\` a ON a.\`id\` = s.\`alternative_id\`
         WHERE a.\`period_id\` = ?`,
        [sourcePeriod.id],
      );
      for (const s of srcScores) {
        const newAltId = altIdMap.get(Number(s.alternative_id));
        const newCritId = critIdMap.get(Number(s.criterion_id));
        if (newAltId && newCritId) {
          await conn.execute(
            `INSERT INTO \`alternative_scores\` (\`alternative_id\`, \`criterion_id\`, \`value\`) VALUES (?, ?, ?)`,
            [newAltId, newCritId, Number(s.value)],
          );
        }
      }
    } else {
      await seedDefaultPeriodDataset(conn, newPeriodId);
    }

    await conn.commit();
    return newPeriodId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function updateEvaluationPeriod(
  periodId: number,
  patch: {
    code?: string;
    name?: string;
    startDate?: string;
    endDate?: string;
    notes?: string;
    status?: PeriodStatus;
    actorName: string;
  },
): Promise<{ ok: true; period: EvaluationPeriod } | { ok: false; error: string; statusCode: number }> {
  const pool = await ensureDatabaseReady();
  const existing = await getPeriodById(periodId);
  if (!existing) {
    return { ok: false, error: 'Periode evaluasi tidak ditemukan.', statusCode: 404 };
  }

  const nextStatus = patch.status ?? existing.status;
  if (existing.status === 'active' && nextStatus !== 'active') {
    return {
      ok: false,
      error: 'Harus selalu ada satu periode berstatus Aktif. Aktifkan periode lain terlebih dahulu.',
      statusCode: 400,
    };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (nextStatus === 'active' && existing.status !== 'active') {
      await conn.execute(
        `UPDATE \`evaluation_periods\` SET \`status\` = 'closed', \`updated_by_name\` = ? WHERE \`status\` = 'active' AND \`id\` != ?`,
        [patch.actorName, periodId],
      );
    }

    await conn.execute(
      `UPDATE \`evaluation_periods\`
       SET \`code\` = ?, \`name\` = ?, \`start_date\` = ?, \`end_date\` = ?, \`status\` = ?, \`notes\` = ?, \`updated_by_name\` = ?
       WHERE \`id\` = ?`,
      [
        patch.code ?? existing.code,
        patch.name ?? existing.name,
        patch.startDate ?? existing.startDate,
        patch.endDate ?? existing.endDate,
        nextStatus,
        patch.notes ?? existing.notes,
        patch.actorName,
        periodId,
      ],
    );

    await conn.commit();
  } catch (err: unknown) {
    await conn.rollback();
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return { ok: false, error: `Kode periode ${patch.code} sudah digunakan.`, statusCode: 409 };
    }
    throw err;
  } finally {
    conn.release();
  }

  const updated = await getPeriodById(periodId);
  return { ok: true, period: updated! };
}

export async function deleteEvaluationPeriod(
  periodId: number,
): Promise<{ ok: true; deleted: EvaluationPeriod } | { ok: false; error: string; statusCode: number }> {
  const pool = await ensureDatabaseReady();
  const existing = await getPeriodById(periodId);
  if (!existing) {
    return { ok: false, error: 'Periode evaluasi tidak ditemukan.', statusCode: 404 };
  }
  if (existing.status === 'active') {
    return {
      ok: false,
      error: 'Periode yang sedang Aktif tidak dapat dihapus. Aktifkan periode lain terlebih dahulu.',
      statusCode: 400,
    };
  }
  const [cntRows] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM \`evaluation_periods\``);
  if (Number(cntRows[0]?.cnt ?? 0) <= 1) {
    return { ok: false, error: 'Minimal harus tersisa satu periode evaluasi.', statusCode: 400 };
  }

  await pool.execute(`DELETE FROM \`evaluation_periods\` WHERE \`id\` = ?`, [periodId]);
  return { ok: true, deleted: existing };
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

export async function resetSpkDatasetOnly(periodId?: number): Promise<EvaluationPeriod> {
  const pool = await ensureDatabaseReady();
  const target = (periodId ? await getPeriodById(periodId) : null) || (await getActivePeriod());
  if (target.status === 'closed') {
    throw new Error('Periode arsip yang sudah Selesai tidak dapat direset.');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      `DELETE s FROM \`alternative_scores\` s
       INNER JOIN \`alternatives\` a ON a.\`id\` = s.\`alternative_id\`
       WHERE a.\`period_id\` = ?`,
      [target.id],
    );
    await conn.execute(`DELETE FROM \`alternatives\` WHERE \`period_id\` = ?`, [target.id]);
    await conn.execute(`DELETE FROM \`criteria\` WHERE \`period_id\` = ?`, [target.id]);

    await seedDefaultPeriodDataset(conn, target.id);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return target;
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
