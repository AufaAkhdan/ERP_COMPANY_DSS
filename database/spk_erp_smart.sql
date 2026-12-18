-- Skema & Data Awal MySQL (XAMPP) - SPK Pemilihan Sistem ERP (Metode SMART)
-- Database: spk_erp_smart (12 Tabel Terpadu: 7 Auth/RBAC/Audit + 1 Periode + 4 Domain SPK)
-- Peran Terpadu: Admin (akses penuh) & User (akses evaluasi & simulasi)
-- Kurs Acuan Terverifikasi: Rp 18.379 / USD | 25 Pengguna | Minimal 50 Ulasan Capterra

CREATE DATABASE IF NOT EXISTS `spk_erp_smart`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `spk_erp_smart`;

-- ============================================================
-- A. TABEL AUTENTIKASI, RBAC, PENGATURAN, & LOG AKTIVITAS (7)
-- ============================================================

CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(64) NOT NULL,
  `permissions_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `role_id` INT NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(64) NOT NULL UNIQUE,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `avatar_url` VARCHAR(255) NULL DEFAULT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `failed_login_count` INT NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL DEFAULT NULL,
  `last_login_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` CHAR(64) PRIMARY KEY,
  `user_id` INT NOT NULL,
  `portal` VARCHAR(16) NOT NULL DEFAULT 'user',
  `ip_address` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  `user_agent` VARCHAR(255) NOT NULL DEFAULT '',
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_sessions_user_exp` (`user_id`, `expires_at`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `token_hash` CHAR(64) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_reset_user_exp` (`user_id`, `expires_at`),
  CONSTRAINT `fk_reset_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `identifier` VARCHAR(160) NOT NULL,
  `portal` VARCHAR(16) NOT NULL DEFAULT 'user',
  `ip_address` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  `is_success` TINYINT(1) NOT NULL DEFAULT 0,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_attempts_ip_portal_time` (`ip_address`, `portal`, `attempted_at`),
  INDEX `idx_attempts_ident_time` (`identifier`, `attempted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL DEFAULT NULL,
  `actor_name` VARCHAR(120) NOT NULL DEFAULT 'Sistem',
  `actor_role` VARCHAR(32) NOT NULL DEFAULT 'guest',
  `action` VARCHAR(64) NOT NULL,
  `entity_type` VARCHAR(48) NOT NULL DEFAULT 'system',
  `entity_id` VARCHAR(64) NOT NULL DEFAULT '',
  `summary` VARCHAR(255) NOT NULL,
  `metadata_json` JSON NULL,
  `ip_address` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_logs_time_action` (`created_at`, `action`),
  CONSTRAINT `fk_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_settings` (
  `setting_key` VARCHAR(64) PRIMARY KEY,
  `setting_value` TEXT NOT NULL,
  `updated_by` INT NULL DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_settings_user` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- B. TABEL PERIODE & DOMAIN SPK METODE SMART (5)
-- ============================================================

CREATE TABLE IF NOT EXISTS `evaluation_periods` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(160) NOT NULL,
  `start_date` DATE NOT NULL,
  `end_date` DATE NOT NULL,
  `status` ENUM('active', 'draft', 'closed') NOT NULL DEFAULT 'draft',
  `notes` TEXT NOT NULL,
  `created_by` INT NULL DEFAULT NULL,
  `created_by_name` VARCHAR(120) NOT NULL DEFAULT 'Sistem',
  `updated_by_name` VARCHAR(120) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_periods_status` (`status`),
  CONSTRAINT `fk_periods_creator` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `criteria` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `period_id` INT NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `type` ENUM('Cost', 'Benefit') NOT NULL,
  `weight` DOUBLE NOT NULL,
  `description` TEXT NOT NULL,
  `is_core` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `uq_criteria_period_code` (`period_id`, `code`),
  CONSTRAINT `fk_criteria_period` FOREIGN KEY (`period_id`) REFERENCES `evaluation_periods`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `assumptions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `period_id` INT NOT NULL,
  `users` INT NOT NULL DEFAULT 25,
  `kurs` DOUBLE NOT NULL DEFAULT 18379,
  `min_reviews` INT NOT NULL DEFAULT 50,
  `sens_target_code` VARCHAR(32) NOT NULL DEFAULT 'C1',
  `sens_weight_up` DOUBLE NOT NULL DEFAULT 150,
  `sens_weight_down` DOUBLE NOT NULL DEFAULT 50,
  UNIQUE KEY `uq_assumptions_period` (`period_id`),
  CONSTRAINT `fk_assumptions_period` FOREIGN KEY (`period_id`) REFERENCES `evaluation_periods`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `alternatives` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `period_id` INT NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `price_per_user` DOUBLE NOT NULL DEFAULT 0,
  `platform_fee_monthly` DOUBLE NOT NULL DEFAULT 0,
  `fixed_fee_yearly` DOUBLE NOT NULL DEFAULT 0,
  `impl_min_months` DOUBLE NOT NULL DEFAULT 1,
  `impl_max_months` DOUBLE NOT NULL DEFAULT 3,
  `company_size_index` INT NOT NULL DEFAULT 2,
  `ease_of_use` DOUBLE NOT NULL DEFAULT 4,
  `customer_service` DOUBLE NOT NULL DEFAULT 4,
  `review_count` INT NOT NULL DEFAULT 50,
  `notes` TEXT NOT NULL,
  `capterra_url` TEXT NOT NULL,
  `pricing_url` TEXT NOT NULL,
  UNIQUE KEY `uq_alternatives_period_code` (`period_id`, `code`),
  CONSTRAINT `fk_alternatives_period` FOREIGN KEY (`period_id`) REFERENCES `evaluation_periods`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `alternative_scores` (
  `alternative_id` INT NOT NULL,
  `criterion_id` INT NOT NULL,
  `value` DOUBLE NOT NULL DEFAULT 0,
  PRIMARY KEY (`alternative_id`, `criterion_id`),
  CONSTRAINT `fk_alt_score_alt` FOREIGN KEY (`alternative_id`) REFERENCES `alternatives`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_alt_score_crit` FOREIGN KEY (`criterion_id`) REFERENCES `criteria`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- C. DATA AWAL (ROLES, SETTINGS, PERIODE, ASUMSI, KRITERIA, 15 ERP)
-- ============================================================

INSERT INTO `roles` (`slug`, `name`, `permissions_json`) VALUES
  ('admin', 'Admin', JSON_ARRAY('spk:read', 'spk:write', 'criteria:delete', 'dataset:reset', 'export:run', 'admin:access', 'users:manage_all', 'settings:write', 'logs:read_all', 'periods:manage')),
  ('user', 'User', JSON_ARRAY('spk:read', 'export:run'))
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `permissions_json` = VALUES(`permissions_json`);

INSERT IGNORE INTO `site_settings` (`setting_key`, `setting_value`) VALUES
  ('app_title', 'ERP·SMART: SPK Pemilihan Sistem ERP'),
  ('case_study', 'Perusahaan manufaktur menengah (80 hingga 100 karyawan, 25 lisensi ERP)'),
  ('academic_footer', 'Aufa Akhdan (NIM 251210031), Sistem Informasi FTI UMBY'),
  ('public_register_enabled', 'true'),
  ('user_login_max_attempts', '5'),
  ('admin_login_max_attempts', '3'),
  ('lockout_minutes', '15');

INSERT IGNORE INTO `evaluation_periods` (`id`, `code`, `name`, `start_date`, `end_date`, `status`, `notes`, `created_by_name`) VALUES
  (1, '2026-Q4', 'Evaluasi ERP Manufaktur Q4 2026', '2026-10-01', '2026-12-31', 'active', 'Evaluasi utama 25 pengguna dengan kurs acuan Rp 18.379 / USD dan minimal 50 ulasan Capterra.', 'Aufa Akhdan');

INSERT IGNORE INTO `assumptions` (`period_id`, `users`, `kurs`, `min_reviews`, `sens_target_code`, `sens_weight_up`, `sens_weight_down`) VALUES
  (1, 25, 18379, 50, 'C1', 150, 50);

INSERT IGNORE INTO `criteria` (`period_id`, `code`, `name`, `type`, `weight`, `description`, `is_core`, `sort_order`) VALUES
  (1, 'C1', 'Biaya lisensi atau langganan per tahun (Juta Rp)', 'Cost', 90, 'Biaya langganan tahunan 25 pengguna dikali kurs USD-IDR (juta Rp).', 1, 1),
  (1, 'C2', 'Estimasi waktu implementasi (bulan, titik tengah)', 'Cost', 65, 'Titik tengah rentang durasi implementasi (bulan).', 1, 2),
  (1, 'C3', 'Kemudahan penggunaan (Capterra Ease of Use, 1 hingga 5)', 'Benefit', 75, 'Sub-rating Ease of Use pengguna di Capterra (skala 1 hingga 5).', 1, 3),
  (1, 'C4', 'Dukungan vendor (Capterra Customer Service, 1 hingga 5)', 'Benefit', 70, 'Sub-rating Customer Service pengguna di Capterra (skala 1 hingga 5).', 1, 4),
  (1, 'C5', 'Skalabilitas (indeks ukuran perusahaan maksimum, 1 hingga 5)', 'Benefit', 80, 'Indeks kapasitas ukuran perusahaan: 1=<=50, 2=51-250, 3=251-1000, 4=1001-5000, 5=>5000.', 1, 5);

INSERT IGNORE INTO `alternatives` (`period_id`, `code`, `name`, `price_per_user`, `platform_fee_monthly`, `fixed_fee_yearly`, `impl_min_months`, `impl_max_months`, `company_size_index`, `ease_of_use`, `customer_service`, `review_count`, `notes`, `capterra_url`, `pricing_url`) VALUES
  (1, 'A1', 'Odoo (Standard)', 31.1, 0, 0, 1, 4, 2, 4.0, 3.9, 1341, 'Harga resmi odoo.com (Standard)', 'https://www.capterra.com/compare/135618-214667/Odoo-vs-SAP-Business-One', 'https://www.erpresearch.com/erp-pricing/open-source-erp'),
  (1, 'A2', 'SAP Business One', 95, 0, 0, 3, 6, 3, 3.9, 4.0, 346, 'ERP SAP untuk UKM', 'https://www.capterra.com/compare/135618-214667/Odoo-vs-SAP-Business-One', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A3', 'Oracle NetSuite', 99, 999, 0, 4, 9, 4, 4.0, 3.8, 2085, 'Cloud dengan biaya platform dasar 999 USD per bulan', 'https://www.capterra.com/compare/135757-212111/NetSuite-vs-Dynamics-365-Business-Central', 'https://www.erpresearch.com/pricing/oracle-netsuite'),
  (1, 'A4', 'Dynamics 365 Business Central', 80, 0, 0, 2, 6, 3, 3.8, 3.8, 211, 'Terintegrasi Microsoft 365', 'https://www.capterra.com/compare/135757-212111/NetSuite-vs-Dynamics-365-Business-Central', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A5', 'Acumatica Cloud ERP', 0, 0, 25000, 4, 8, 3, 4.2, 4.1, 243, 'Cloud berbasis resource tanpa batas pengguna', 'https://www.capterra.com/compare/96371-135618/Acumatica-Cloud-ERP-vs-Odoo', 'https://www.erpresearch.com/en-us/acumatica-overview'),
  (1, 'A6', 'SAP S/4HANA Cloud (Public)', 180, 0, 0, 3, 6, 4, 3.8, 4.0, 361, 'Kelas enterprise, edisi cloud publik', 'https://www.capterra.com/compare/152293-213927/SAP-S-4HANA-vs-Sage-X3', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A7', 'Epicor Kinetic', 100, 0, 0, 5, 10, 4, 3.6, 3.3, 185, 'Spesialis manufaktur', 'https://www.capterra.com/compare/157279-249741/Dynamics-365-vs-Kinetic', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A8', 'Sage X3', 100, 0, 0, 4, 9, 4, 4.3, 4.2, 180, 'Manufaktur proses', 'https://www.capterra.com/p/213927/Sage-X3/', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A9', 'SYSPRO ERP', 75, 0, 0, 3, 6, 3, 4.0, 4.2, 105, 'Manufaktur dan distribusi', 'https://www.capterra.com/compare/6963-227232/SYSPRO-ERP-vs-Sage-100cloud', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A10', 'MRPeasy', 49, 0, 0, 1, 3, 2, 4.4, 4.5, 173, 'MRP cloud untuk pabrik kecil', 'https://www.capterra.com/compare/127382-134177/Cetec-ERP-vs-MRPEasy', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A11', 'ERPNext', 0, 0, 0, 1, 3, 2, 4.5, 4.1, 140, 'Open source self-hosted dengan lisensi gratis', 'https://www.capterra.com/compare/164441-213927/ERPNext-vs-Sage-X3', 'https://www.erpresearch.com/erp-pricing/open-source-erp'),
  (1, 'A12', 'Priority ERP', 60, 0, 0, 3, 6, 3, 4.2, 4.0, 60, 'Manufaktur dan distribusi', 'https://www.capterra.com/p/142289/Priority-Software/', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A13', 'Sage 300', 75, 0, 0, 4, 8, 3, 3.8, 3.8, 228, 'Multi-entitas on-premise atau hybrid', 'https://www.capterra.com/compare/180283-213927/Sage-300cloud-vs-Sage-X3', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A14', 'Sage 100', 55, 0, 0, 3, 6, 2, 3.9, 3.8, 414, 'On-premise untuk UKM', 'https://www.capterra.com/compare/6963-227232/SYSPRO-ERP-vs-Sage-100cloud', 'https://www.erpresearch.com/erp-pricing/per-user-pricing'),
  (1, 'A15', 'Cetec ERP', 50, 0, 0, 1, 3, 2, 4.5, 4.5, 53, 'MRP cloud untuk job shop', 'https://www.capterra.com/compare/127382-134177/Cetec-ERP-vs-MRPEasy', 'https://www.erpresearch.com/erp-pricing/per-user-pricing');
