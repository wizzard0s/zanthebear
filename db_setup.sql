-- ============================================================
--  Zanthebear database schema
--  Database: zathebe_gymsite
--  Run once to initialise all tables
-- ============================================================

SET NAMES utf8mb4;

-- ── users ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            INT          AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(80)  NOT NULL UNIQUE,
  email         VARCHAR(120) NOT NULL UNIQUE,
  type          ENUM('admin','manager','trainer','affiliate','member') NOT NULL DEFAULT 'member',
  password_hash VARCHAR(255) NOT NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── user_sessions ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_sessions (
  id         INT         AUTO_INCREMENT PRIMARY KEY,
  user_id    INT         NOT NULL,
  token      VARCHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_token   (token),
  KEY idx_user_id (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── packages ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS packages (
  id                           INT            AUTO_INCREMENT PRIMARY KEY,
  name                         VARCHAR(120)   NOT NULL,
  description                  TEXT,
  total_hours                  DECIMAL(6,2)   NOT NULL DEFAULT 0,
  price                        DECIMAL(10,2)  NOT NULL DEFAULT 0,
  default_affiliate_commission DECIMAL(10,2)  NOT NULL DEFAULT 0,
  created_at                   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── trainer_package_assignments ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS trainer_package_assignments (
  id                INT           AUTO_INCREMENT PRIMARY KEY,
  trainer_id        INT           NOT NULL,
  package_id        INT           NOT NULL,
  commission_override DECIMAL(10,2) DEFAULT NULL,
  is_active         TINYINT(1)    NOT NULL DEFAULT 1,
  created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_trainer_package (trainer_id, package_id),
  KEY idx_trainer   (trainer_id),
  KEY idx_package   (package_id),
  FOREIGN KEY (trainer_id) REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── package_sales ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS package_sales (
  id                INT           AUTO_INCREMENT PRIMARY KEY,
  package_id        INT           NOT NULL,
  trainer_id        INT           NOT NULL,
  affiliate_id      INT           NOT NULL,
  customer_name     VARCHAR(120)  NOT NULL,
  customer_email    VARCHAR(120)  NOT NULL,
  customer_phone    VARCHAR(30)   DEFAULT NULL,
  sale_price        DECIMAL(10,2) NOT NULL,
  commission_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  status            ENUM('pending','transac','paid','cancelled') NOT NULL DEFAULT 'pending',
  sale_date         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_affiliate (affiliate_id),
  KEY idx_trainer   (trainer_id),
  KEY idx_status    (status),
  FOREIGN KEY (package_id)   REFERENCES packages(id) ON DELETE RESTRICT,
  FOREIGN KEY (trainer_id)   REFERENCES users(id)    ON DELETE RESTRICT,
  FOREIGN KEY (affiliate_id) REFERENCES users(id)    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── seed: default admin user ─────────────────────────────────────────────────
-- Password: M@M@5t3r_123_!@#
INSERT IGNORE INTO users (username, email, type, password_hash, is_active)
VALUES (
  'admin',
  'admin@zanthebear.co.za',
  'admin',
  '$2b$10$gX11AcUUg/Cjix90Q4sdM..fR1YKYycs0l6cTG3cp28nHLEW8rioq',
  1
);
-- To reset password via SQL:
-- UPDATE users SET password_hash = '<new_bcrypt_hash>' WHERE username='admin';
