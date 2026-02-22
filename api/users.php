<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo  = getPDO();
$user = requireAuth($pdo);
requireRole($user, ['admin', 'manager']);

// Ensure user_totp table exists (safe on shared hosting - no ALTER TABLE)
$pdo->exec("CREATE TABLE IF NOT EXISTS user_totp (
    user_id   INT PRIMARY KEY,
    secret    VARCHAR(64)  NOT NULL,
    enabled   TINYINT(1)   NOT NULL DEFAULT 0,
    updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)");

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ── List all users ────────────────────────────────────────────────────────────
if ($method === 'GET') {
    $stmt = $pdo->query(
        'SELECT u.id, u.username, u.email, u.cell, u.type, u.is_active, u.created_at,
                IFNULL(t.enabled, 0) AS totp_enabled
           FROM users u
           LEFT JOIN user_totp t ON t.user_id = u.id
          ORDER BY u.username'
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Helper: validate cell ────────────────────────────────────────────────────
function validateCell(string $cell): void {
    if ($cell !== '' && !preg_match('/^\d{10}$/', $cell))
        jsonError('Cell number must be exactly 10 digits', 422);
}

// ── Create user ───────────────────────────────────────────────────────────────
if ($method === 'POST' && !$action) {
    $b = json_decode(file_get_contents('php://input'), true);
    if (empty($b['password'])) jsonError('Password required');
    if (empty($b['username'])) jsonError('Username required');
    validateCell($b['cell'] ?? '');

    $hash = password_hash($b['password'], PASSWORD_BCRYPT);
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO users (username, email, cell, type, password_hash, is_active, created_at)
             VALUES (?,?,?,?,?,1,NOW())'
        );
        $stmt->execute([$b['username'], $b['email'] ?? '', $b['cell'] ?? '', $b['type'] ?? 'member', $hash]);
        jsonResponse(['success' => true, 'data' => ['id' => $pdo->lastInsertId()]], 201);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') jsonError('Username or email already exists', 409);
        jsonError('Database error: ' . $e->getMessage(), 500);
    }
}

// ── Update user (PUT /users.php?id=X) ─────────────────────────────────────────
if ($method === 'PUT' || ($method === 'POST' && $action === 'update')) {
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);
    validateCell($b['cell'] ?? '');

    if (!empty($b['password'])) {
        $hash = password_hash($b['password'], PASSWORD_BCRYPT);
        $stmt = $pdo->prepare(
            'UPDATE users SET username=?, email=?, cell=?, type=?, is_active=?, password_hash=? WHERE id=?'
        );
        $stmt->execute([$b['username'], $b['email'], $b['cell'] ?? '', $b['type'], (int)$b['isActive'], $hash, $id]);
    } else {
        $stmt = $pdo->prepare(
            'UPDATE users SET username=?, email=?, cell=?, type=?, is_active=? WHERE id=?'
        );
        $stmt->execute([$b['username'], $b['email'], $b['cell'] ?? '', $b['type'], (int)$b['isActive'], $id]);
    }
    jsonResponse(['success' => true]);
}

// ── Delete user ───────────────────────────────────────────────────────────────
if ($method === 'DELETE' || ($method === 'POST' && $action === 'delete')) {
    $id = intval($_GET['id'] ?? 0);
    if ($id === $user['id']) jsonError('Cannot delete yourself');
    $pdo->prepare('DELETE FROM users WHERE id=?')->execute([$id]);
    jsonResponse(['success' => true]);
}

jsonError('Method not allowed', 405);
