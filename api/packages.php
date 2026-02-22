<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo    = getPDO();
$user   = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

function ensureAffPkgTable($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS affiliate_package_permissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trainer_id INT NOT NULL,
        affiliate_id INT NOT NULL,
        package_id INT NOT NULL,
        is_active TINYINT(1) DEFAULT 1,
        created_at DATETIME DEFAULT NOW(),
        UNIQUE KEY ux_aff_pkg (trainer_id, affiliate_id, package_id)
    )");
}

// ── Trainer: get own available packages (all, for trainer's own view) ────────
if ($method === 'GET' && $action === 'my_packages') {
    requireRole($user, ['trainer']);
    $stmt = $pdo->prepare(
        'SELECT p.id, p.name, p.description, p.total_hours, p.price,
                COALESCE(ta.commission_override, p.default_affiliate_commission) AS commission
           FROM packages p
           JOIN trainer_package_assignments ta ON ta.package_id = p.id
          WHERE ta.trainer_id = ? AND ta.is_active = 1
          ORDER BY p.name'
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Trainer: get/set affiliate package permissions ───────────────────────────
if ($method === 'GET' && $action === 'affiliate_pkg_permissions') {
    requireRole($user, ['trainer']);
    ensureAffPkgTable($pdo);
    $stmt = $pdo->prepare(
        'SELECT affiliate_id, package_id, is_active
           FROM affiliate_package_permissions
          WHERE trainer_id = ?'
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

if ($method === 'POST' && $action === 'toggle_affiliate_pkg') {
    requireRole($user, ['trainer']);
    ensureAffPkgTable($pdo);
    $b           = json_decode(file_get_contents('php://input'), true);
    $affiliateId = intval($b['affiliateId'] ?? 0);
    $packageId   = intval($b['packageId']   ?? 0);
    $isActive    = isset($b['isActive']) ? (int)$b['isActive'] : 1;
    if (!$affiliateId || !$packageId) jsonError('affiliateId and packageId required');
    $stmt = $pdo->prepare(
        'INSERT INTO affiliate_package_permissions (trainer_id, affiliate_id, package_id, is_active, created_at)
         VALUES (?,?,?,?,NOW())
         ON DUPLICATE KEY UPDATE is_active=VALUES(is_active)'
    );
    $stmt->execute([$user['id'], $affiliateId, $packageId, $isActive]);
    jsonResponse(['success' => true]);
}

// ── Trainer: get packages available for a specific affiliate ─────────────────
if ($method === 'GET' && $action === 'trainer_packages') {
    $trainerId = intval($_GET['trainer_id'] ?? 0) ?: $user['id'];
    if ($user['type'] === 'affiliate') {
        ensureAffPkgTable($pdo);
        $stmt = $pdo->prepare(
            'SELECT p.id, p.name, p.description, p.total_hours, p.price,
                    COALESCE(ta.commission_override, p.default_affiliate_commission) AS commission
               FROM packages p
               JOIN trainer_package_assignments ta ON ta.package_id = p.id AND ta.trainer_id = ?
               JOIN affiliate_package_permissions app
                 ON app.package_id = p.id AND app.trainer_id = ? AND app.affiliate_id = ? AND app.is_active = 1
              WHERE ta.is_active = 1'
        );
        $stmt->execute([$trainerId, $trainerId, $user['id']]);
    } else {
        $stmt = $pdo->prepare(
            'SELECT p.id, p.name, p.description, p.total_hours, p.price,
                    COALESCE(ta.commission_override, p.default_affiliate_commission) AS commission
               FROM packages p
               JOIN trainer_package_assignments ta ON ta.package_id = p.id
              WHERE ta.trainer_id = ? AND ta.is_active = 1'
        );
        $stmt->execute([$trainerId]);
    }
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Admin/Manager: list all packages ─────────────────────────────────────────
if ($method === 'GET' && !$action) {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query('SELECT id, name, description, total_hours, price, default_affiliate_commission, is_active FROM packages ORDER BY name');
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Create package ────────────────────────────────────────────────────────────
if ($method === 'POST' && !$action) {
    requireRole($user, ['admin', 'manager']);
    $b = json_decode(file_get_contents('php://input'), true);
    $stmt = $pdo->prepare(
        'INSERT INTO packages (name, description, total_hours, price, default_affiliate_commission, is_active, created_at)
         VALUES (?,?,?,?,?,?,NOW())'
    );
    $stmt->execute([$b['name'], $b['description']??'', $b['totalHours'], $b['price'], $b['defaultAffiliateCommission'], isset($b['isActive']) ? (int)$b['isActive'] : 1]);
    jsonResponse(['success' => true, 'data' => ['id' => $pdo->lastInsertId()]], 201);
}

// ── Update package (POST /packages.php?action=update&id=X) ──────────────────
if ($method === 'PUT' || ($method === 'POST' && $action === 'update')) {
    requireRole($user, ['admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);
    $stmt = $pdo->prepare(
        'UPDATE packages SET name=?, description=?, total_hours=?, price=?, default_affiliate_commission=?, is_active=? WHERE id=?'
    );
    $stmt->execute([$b['name'], $b['description']??'', $b['totalHours'], $b['price'], $b['defaultAffiliateCommission'], isset($b['isActive']) ? (int)$b['isActive'] : 1, $id]);
    jsonResponse(['success' => true]);
}

// ── Delete package (POST /packages.php?action=delete&id=X) ───────────────────
if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
    requireRole($user, ['admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM packages WHERE id=?')->execute([$id]);
    jsonResponse(['success' => true]);
}

// ── Assign package to trainer ─────────────────────────────────────────────────
if ($method === 'POST' && $action === 'assign') {
    requireRole($user, ['admin', 'manager']);
    $b = json_decode(file_get_contents('php://input'), true);
    $stmt = $pdo->prepare(
        'INSERT INTO trainer_package_assignments (trainer_id, package_id, commission_override, is_active, created_at)
         VALUES (?,?,?,1,NOW())
         ON DUPLICATE KEY UPDATE commission_override=VALUES(commission_override), is_active=1'
    );
    $stmt->execute([$b['trainerId'], $b['packageId'], $b['commissionOverride'] ?? null]);
    jsonResponse(['success' => true], 201);
}

// ── Get all trainer assignments ───────────────────────────────────────────────
if ($method === 'GET' && $action === 'assignments') {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query(
        'SELECT ta.id, ta.trainer_id, u.username AS trainer_username,
                ta.package_id, p.name AS package_name, p.price,
                COALESCE(ta.commission_override, p.default_affiliate_commission) AS effective_commission,
                ta.commission_override, ta.is_active
           FROM trainer_package_assignments ta
           JOIN users u   ON u.id = ta.trainer_id
           JOIN packages p ON p.id = ta.package_id
          ORDER BY u.username, p.name'
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Update assignment (POST /packages.php?action=toggle_assignment&id=X) ──────
if ($method === 'PATCH' || ($method === 'POST' && $action === 'toggle_assignment')) {
    requireRole($user, ['admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);
    $active = isset($b['isActive']) ? (int)$b['isActive'] : null;
    if ($active !== null) {
        $pdo->prepare('UPDATE trainer_package_assignments SET is_active=? WHERE id=?')->execute([$active, $id]);
    }
    jsonResponse(['success' => true]);
}

jsonError('Method not allowed', 405);
