<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo    = getPDO();
$user   = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'pending';

// ── GET pending commissions ───────────────────────────────────────────────────
if ($method === 'GET' && $action === 'pending') {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query(
        "SELECT ps.id, ps.sale_date, ps.status, ps.sale_price, ps.commission_amount,
                ps.customer_email,
                p.name  AS package_name,
                a.id    AS affiliate_id,
                a.username AS affiliate_username,
                t.username AS trainer_name
           FROM package_sales ps
           JOIN packages p ON p.id = ps.package_id
           JOIN users    a ON a.id = ps.affiliate_id
           JOIN users    t ON t.id = ps.trainer_id
          WHERE ps.status IN ('pending','transac')
          ORDER BY a.username, ps.sale_date"
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── GET commission history ────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'history') {
    requireRole($user, ['admin', 'manager']);
    $stmt = $pdo->query(
        'SELECT ps.id, ps.sale_date, ps.status, ps.sale_price, ps.commission_amount,
                ps.customer_email,
                p.name  AS package_name,
                a.username AS affiliate_username
           FROM package_sales ps
           JOIN packages p ON p.id = ps.package_id
           JOIN users    a ON a.id = ps.affiliate_id
          ORDER BY ps.sale_date DESC
          LIMIT 200'
    );
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── POST mark commission as paid ──────────────────────────────────────────────
if ($method === 'POST' && $action === 'mark_paid') {
    requireRole($user, ['admin', 'manager']);
    $b  = json_decode(file_get_contents('php://input'), true);
    $id = intval($b['saleId'] ?? 0);
    if (!$id) jsonError('saleId required');
    $pdo->prepare("UPDATE package_sales SET status='paid' WHERE id=?")->execute([$id]);
    jsonResponse(['success' => true]);
}

jsonError('Not found', 404);
