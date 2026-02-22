<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo    = getPDO();
$user   = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ── Affiliates assigned to the currently logged-in trainer ──────────────────
if ($method === 'GET' && $action === 'my_affiliates') {
    requireRole($user, ['trainer']);
    $stmt = $pdo->prepare(
        "SELECT a.id, a.username, a.email, a.cell
           FROM affiliate_trainer_assignments ata
           JOIN users a ON a.id = ata.affiliate_id
          WHERE ata.trainer_id = ? AND ata.is_active = 1
          ORDER BY a.username"
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Trainers assigned to the currently logged-in affiliate ──────────────────
if ($method === 'GET' && $action === 'my_trainers') {
    $stmt = $pdo->prepare(
        "SELECT t.id, t.username, t.email
           FROM affiliate_trainer_assignments ata
           JOIN users t ON t.id = ata.trainer_id
          WHERE ata.affiliate_id = ? AND ata.is_active = 1
          ORDER BY t.username"
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── List all active affiliates ────────────────────────────────────────────────
if ($method === 'GET' && $action === 'affiliates') {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query(
        "SELECT id, username, email, cell FROM users
          WHERE type='affiliate' AND is_active=1 ORDER BY username"
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── List affiliate-trainer assignments ────────────────────────────────────────
if ($method === 'GET' && $action === 'list') {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query(
        "SELECT ata.id, ata.trainer_id, t.username AS trainer_username,
                ata.affiliate_id, a.username AS affiliate_username, a.cell AS affiliate_cell,
                ata.is_active
           FROM affiliate_trainer_assignments ata
           JOIN users t ON t.id = ata.trainer_id
           JOIN users a ON a.id = ata.affiliate_id
          ORDER BY t.username, a.username"
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Assign affiliate to trainer ───────────────────────────────────────────────
if ($method === 'POST' && $action === 'assign') {
    requireRole($user, ['admin', 'manager']);
    $b = json_decode(file_get_contents('php://input'), true);
    $trainerId   = intval($b['trainerId']   ?? 0);
    $affiliateId = intval($b['affiliateId'] ?? 0);
    if (!$trainerId || !$affiliateId) jsonError('trainerId and affiliateId required');
    $stmt = $pdo->prepare(
        'INSERT INTO affiliate_trainer_assignments (trainer_id, affiliate_id, is_active, created_at)
         VALUES (?,?,1,NOW())
         ON DUPLICATE KEY UPDATE is_active=1'
    );
    $stmt->execute([$trainerId, $affiliateId]);
    jsonResponse(['success' => true], 201);
}

// ── Toggle assignment active/inactive ─────────────────────────────────────────
if ($method === 'POST' && $action === 'toggle') {
    requireRole($user, ['admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);
    $active = isset($b['isActive']) ? (int)$b['isActive'] : null;
    if ($active !== null) {
        $pdo->prepare('UPDATE affiliate_trainer_assignments SET is_active=? WHERE id=?')->execute([$active, $id]);
    }
    jsonResponse(['success' => true]);
}

jsonError('Not found', 404);
