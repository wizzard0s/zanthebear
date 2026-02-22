<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo    = getPDO();
$user   = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ── Auto-add date columns if missing (best-effort, ignore if no ALTER perms) ─
try { $pdo->exec('ALTER TABLE package_sales ADD COLUMN transac_date DATETIME NULL'); } catch(Throwable $e) {}
try { $pdo->exec('ALTER TABLE package_sales ADD COLUMN payment_date DATETIME NULL'); } catch(Throwable $e) {}

// Helper: does a column exist?
function colExists(PDO $pdo, string $col): bool {
    $r = $pdo->query("SHOW COLUMNS FROM package_sales LIKE '$col'")->fetch();
    return $r !== false;
}
$hasTransacDate = colExists($pdo, 'transac_date');
$hasPaymentDate = colExists($pdo, 'payment_date');

// ── Affiliate: get own sales ──────────────────────────────────────────────────
if ($method === 'GET' && $action === 'my') {
    $stmt = $pdo->prepare(
        'SELECT ps.id, ps.sale_date, ps.status, ps.sale_price, ps.commission_amount,
                ps.customer_name, ps.customer_email, ps.customer_phone,
                p.name AS package_name,
                t.username AS trainer_name
           FROM package_sales ps
           JOIN packages p ON p.id = ps.package_id
           JOIN users    t ON t.id = ps.trainer_id
          WHERE ps.affiliate_id = ?
          ORDER BY ps.sale_date DESC'
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Trainer: get own sales ────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'trainer') {
    $stmt = $pdo->prepare(
        'SELECT ps.id, ps.sale_date, ps.status, ps.sale_price, ps.commission_amount,
                ps.customer_name, ps.customer_email, ps.customer_phone,
                p.name AS package_name,
                a.username AS affiliate_name
           FROM package_sales ps
           JOIN packages p ON p.id = ps.package_id
           JOIN users    a ON a.id = ps.affiliate_id
          WHERE ps.trainer_id = ?
          ORDER BY ps.sale_date DESC'
    );
    $stmt->execute([$user['id']]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── Create sale (POST) ────────────────────────────────────────────────────────
if ($method === 'POST' && !$action) {
    $b = json_decode(file_get_contents('php://input'), true);

    // Lookup the commission for this package/trainer combo
    $stmt = $pdo->prepare(
        'SELECT COALESCE(ta.commission_override, p.default_affiliate_commission) AS commission,
                p.price
           FROM packages p
           LEFT JOIN trainer_package_assignments ta
                  ON ta.package_id = p.id AND ta.trainer_id = ?
          WHERE p.id = ?'
    );
    $stmt->execute([$b['trainerId'], $b['packageId']]);
    $pkg = $stmt->fetch();
    if (!$pkg) jsonError('Package not found', 404);

    $salePrice  = $b['salePrice']  ?? $pkg['price'];
    $commission = $b['commissionAmount'] ?? $pkg['commission'];

    $ins = $pdo->prepare(
        'INSERT INTO package_sales
         (package_id, trainer_id, affiliate_id, customer_name, customer_email, customer_phone,
          sale_price, commission_amount, status, sale_date)
         VALUES (?,?,?,?,?,?,?,?,\'pending\',NOW())'
    );
    $ins->execute([
        $b['packageId'],
        $b['trainerId'],
        $user['id'],          // affiliate = currently authed user
        $b['customerName'],
        $b['customerEmail'],
        $b['customerPhone'] ?? null,
        $salePrice,
        $commission,
    ]);
    jsonResponse(['success' => true, 'data' => ['id' => $pdo->lastInsertId()]], 201);
}

// ── Affiliate: edit lead customer details (POST ?action=edit_sale&id=X) ──────
if ($method === 'POST' && $action === 'edit_sale') {
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);

    $sale = $pdo->prepare('SELECT * FROM package_sales WHERE id=?');
    $sale->execute([$id]);
    $row = $sale->fetch();
    if (!$row) jsonError('Sale not found', 404);

    // Affiliates may only edit their own leads; admins/managers may edit any
    if (!hasRole($user, ['admin','manager'])) {
        if ($row['affiliate_id'] != $user['id']) jsonError('Forbidden', 403);
        if (in_array($row['status'], ['paid','cancelled'], true)) jsonError('Cannot edit a paid or cancelled lead', 400);
    }

    $name  = trim($b['customerName']  ?? '');
    $phone = trim($b['customerPhone'] ?? '');
    $email = trim($b['customerEmail'] ?? '');
    if (!$name || !$phone) jsonError('Name and phone are required');

    $pdo->prepare(
        'UPDATE package_sales SET customer_name=?, customer_phone=?, customer_email=? WHERE id=?'
    )->execute([$name, $phone, $email ?: null, $id]);
    jsonResponse(['success' => true]);
}

// ── Update sale status (POST /sales.php?action=update_status&id=X) ──────────
if ($method === 'PATCH' || ($method === 'POST' && $action === 'update_status')) {
    $id = intval($_GET['id'] ?? 0);
    $b  = json_decode(file_get_contents('php://input'), true);
    $newStatus = $b['status'] ?? '';
    $allowed   = ['pending', 'transac', 'paid', 'cancelled'];
    if (!in_array($newStatus, $allowed, true)) jsonError('Invalid status');

    // Trainers may only update their own sales; affiliates their own; admin/manager any
    $sale = $pdo->prepare('SELECT * FROM package_sales WHERE id=?');
    $sale->execute([$id]);
    $row = $sale->fetch();
    if (!$row) jsonError('Sale not found', 404);

    if (!hasRole($user, ['admin','manager'])) {
        if ($user['type'] === 'trainer'   && $row['trainer_id']   != $user['id']) jsonError('Forbidden', 403);
        if ($user['type'] === 'affiliate' && $row['affiliate_id'] != $user['id']) jsonError('Forbidden', 403);
    }

    $dateField = '';
    if ($newStatus === 'transac' && $hasTransacDate) $dateField = ', transac_date = NOW()';
    if ($newStatus === 'paid'    && $hasPaymentDate) $dateField = ', payment_date = NOW()';
    $pdo->prepare("UPDATE package_sales SET status=? {$dateField} WHERE id=?")->execute([$newStatus, $id]);
    jsonResponse(['success' => true]);
}

// ── Trainer: payment panel stats + transacted leads ──────────────────────────
if ($method === 'GET' && $action === 'payment_panel') {
    if ($user['type'] !== 'trainer') jsonError('Forbidden', 403);

    // Outstanding commission (transac status)
    $stmt = $pdo->prepare(
        'SELECT COALESCE(SUM(commission_amount),0) AS outstanding
           FROM package_sales WHERE trainer_id=? AND status=\'transac\''
    );
    $stmt->execute([$user['id']]);
    $outstanding = (float)$stmt->fetchColumn();

    // Paid commission this calendar month (use payment_date if available, else sale_date)
    $dateCol = $hasPaymentDate ? 'payment_date' : 'sale_date';
    $stmt = $pdo->prepare(
        "SELECT COALESCE(SUM(commission_amount),0) AS paid_month
           FROM package_sales
          WHERE trainer_id=? AND status='paid'
            AND YEAR({$dateCol})=YEAR(NOW()) AND MONTH({$dateCol})=MONTH(NOW())"
    );
    $stmt->execute([$user['id']]);
    $paidMonth = (float)$stmt->fetchColumn();

    // All transacted leads (use transac_date if available)
    $dateSel  = $hasTransacDate ? 'ps.transac_date' : 'ps.sale_date AS transac_date';
    $dateSort = $hasTransacDate ? 'ps.transac_date' : 'ps.sale_date';
    $stmt = $pdo->prepare(
        "SELECT ps.id, ps.sale_date, {$dateSel}, ps.sale_price, ps.commission_amount,
                ps.customer_name, ps.customer_phone,
                p.name AS package_name,
                a.username AS affiliate_name, a.id AS affiliate_id
           FROM package_sales ps
           JOIN packages p ON p.id = ps.package_id
           JOIN users    a ON a.id = ps.affiliate_id
          WHERE ps.trainer_id=? AND ps.status='transac'
          ORDER BY a.username, {$dateSort} DESC"
    );
    $stmt->execute([$user['id']]);
    $leads = $stmt->fetchAll();

    jsonResponse(['success' => true, 'data' => [
        'outstanding' => $outstanding,
        'paid_month'  => $paidMonth,
        'leads'       => $leads,
    ]]);
}

// ── Trainer: bulk mark as paid ───────────────────────────────────────────────
if ($method === 'POST' && $action === 'bulk_pay') {
    if ($user['type'] !== 'trainer') jsonError('Forbidden', 403);
    $b   = json_decode(file_get_contents('php://input'), true);
    $ids = array_map('intval', $b['ids'] ?? []);
    if (empty($ids)) jsonError('No IDs provided');

    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $params = array_merge([$user['id']], $ids);
    $paymentSet = $hasPaymentDate ? ", payment_date=NOW()" : "";
    $pdo->prepare(
        "UPDATE package_sales
            SET status='paid'{$paymentSet}
          WHERE trainer_id=? AND status='transac' AND id IN ({$placeholders})"
    )->execute($params);
    jsonResponse(['success' => true]);
}

// ── Trainer: stats report ──────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'stats') {
    if ($user['type'] !== 'trainer') jsonError('Forbidden', 403);

    // SA tax year default: 1 Mar → 28/29 Feb
    $now   = new DateTime();
    $month = (int)$now->format('n');
    $year  = (int)$now->format('Y');
    $taxStart = $month >= 3
        ? "{$year}-03-01"
        : (($year-1) . '-03-01');
    $taxEnd   = $month >= 3
        ? (($year+1) . '-02-28')
        : "{$year}-02-28";

    $from = $_GET['from'] ?? $taxStart;
    $to   = $_GET['to']   ?? $taxEnd;

    // Overall totals
    // SARS note: pending = prospect (not revenue), cancelled = void.
    // Revenue is only recognised once a sale is confirmed (transac or paid).
    $stmt = $pdo->prepare(
        "SELECT
            COUNT(*) AS lead_count,
            SUM(CASE WHEN status='pending'   THEN 1 ELSE 0 END) AS count_pending,
            SUM(CASE WHEN status='transac'   THEN 1 ELSE 0 END) AS count_transac,
            SUM(CASE WHEN status='paid'      THEN 1 ELSE 0 END) AS count_paid,
            SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS count_cancelled,
            -- confirmed sales = transac + paid (excludes pending & cancelled)
            COALESCE(SUM(CASE WHEN status IN ('transac','paid') THEN sale_price ELSE 0 END), 0) AS revenue_confirmed,
            -- cash actually received
            COALESCE(SUM(CASE WHEN status='paid' THEN sale_price ELSE 0 END), 0) AS revenue_received,
            -- commission already disbursed
            COALESCE(SUM(CASE WHEN status='paid' THEN commission_amount ELSE 0 END), 0) AS commission_paid,
            -- commission owed but not yet paid
            COALESCE(SUM(CASE WHEN status='transac' THEN commission_amount ELSE 0 END), 0) AS commission_outstanding
         FROM package_sales
        WHERE trainer_id = ? AND sale_date BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY)"
    );
    $stmt->execute([$user['id'], $from, $to]);
    $totals = $stmt->fetch();

    // Per-affiliate breakdown
    $stmt = $pdo->prepare(
        "SELECT
            a.id AS affiliate_id,
            a.username AS affiliate_name,
            COUNT(*) AS lead_count,
            SUM(CASE WHEN ps.status IN ('transac','paid') THEN 1 ELSE 0 END) AS leads_sold,
            SUM(CASE WHEN ps.status='paid'      THEN 1 ELSE 0 END) AS leads_paid,
            SUM(CASE WHEN ps.status='cancelled' THEN 1 ELSE 0 END) AS leads_cancelled,
            COUNT(DISTINCT CASE WHEN ps.status IN ('transac','paid') THEN ps.package_id END) AS packages_sold,
            COALESCE(SUM(CASE WHEN ps.status IN ('transac','paid') THEN ps.sale_price ELSE 0 END), 0) AS revenue_confirmed,
            COALESCE(SUM(CASE WHEN ps.status='paid'   THEN ps.commission_amount ELSE 0 END), 0) AS commission_paid,
            COALESCE(SUM(CASE WHEN ps.status='transac' THEN ps.commission_amount ELSE 0 END), 0) AS commission_outstanding
         FROM package_sales ps
         JOIN users a ON a.id = ps.affiliate_id
        WHERE ps.trainer_id = ? AND ps.sale_date BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY a.id, a.username
        ORDER BY revenue_confirmed DESC"
    );
    $stmt->execute([$user['id'], $from, $to]);
    $byAffiliate = $stmt->fetchAll();

    jsonResponse(['success' => true, 'data' => [
        'from'        => $from,
        'to'          => $to,
        'totals'      => $totals,
        'affiliates'  => $byAffiliate,
        'tax_start'   => $taxStart,
        'tax_end'     => $taxEnd,
    ]]);
}

// ── Affiliate: stats panel ─────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'affiliate_stats') {
    if ($user['type'] !== 'affiliate') jsonError('Forbidden', 403);

    $now   = new DateTime();
    $month = (int)$now->format('n');
    $year  = (int)$now->format('Y');
    $taxStart = $month >= 3 ? "{$year}-03-01" : (($year-1) . '-03-01');
    $taxEnd   = $month >= 3 ? (($year+1) . '-02-28') : "{$year}-02-28";

    $from = $_GET['from'] ?? $taxStart;
    $to   = $_GET['to']   ?? $taxEnd;

    // Summary totals for this affiliate
    $stmt = $pdo->prepare(
        "SELECT
            COUNT(*) AS lead_count,
            SUM(CASE WHEN status='pending'   THEN 1 ELSE 0 END) AS count_pending,
            SUM(CASE WHEN status='transac'   THEN 1 ELSE 0 END) AS count_transac,
            SUM(CASE WHEN status='paid'      THEN 1 ELSE 0 END) AS count_paid,
            SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS count_cancelled,
            COALESCE(SUM(commission_amount), 0)                                                        AS commission_total,
            COALESCE(SUM(CASE WHEN status='paid'    THEN commission_amount ELSE 0 END), 0)             AS commission_paid,
            COALESCE(SUM(CASE WHEN status='transac' THEN commission_amount ELSE 0 END), 0)             AS commission_outstanding,
            COALESCE(SUM(CASE WHEN status='pending' THEN commission_amount ELSE 0 END), 0)             AS commission_pending
         FROM package_sales
        WHERE affiliate_id = ? AND status != 'cancelled'
          AND sale_date BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY)"
    );
    $stmt->execute([$user['id'], $from, $to]);
    $totals = $stmt->fetch();

    // Per-trainer breakdown
    $stmt = $pdo->prepare(
        "SELECT
            t.id AS trainer_id,
            t.username AS trainer_name,
            COUNT(*) AS lead_count,
            SUM(CASE WHEN ps.status='pending'   THEN 1 ELSE 0 END) AS count_pending,
            SUM(CASE WHEN ps.status='transac'   THEN 1 ELSE 0 END) AS count_transac,
            SUM(CASE WHEN ps.status='paid'      THEN 1 ELSE 0 END) AS count_paid,
            SUM(CASE WHEN ps.status='cancelled' THEN 1 ELSE 0 END) AS count_cancelled,
            COALESCE(SUM(CASE WHEN ps.status='paid'    THEN ps.commission_amount ELSE 0 END), 0) AS commission_paid,
            COALESCE(SUM(CASE WHEN ps.status='transac' THEN ps.commission_amount ELSE 0 END), 0) AS commission_outstanding
         FROM package_sales ps
         JOIN users t ON t.id = ps.trainer_id
        WHERE ps.affiliate_id = ?
          AND ps.sale_date BETWEEN ? AND DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY t.id, t.username
        ORDER BY lead_count DESC"
    );
    $stmt->execute([$user['id'], $from, $to]);
    $byTrainer = $stmt->fetchAll();

    jsonResponse(['success' => true, 'data' => [
        'from'      => $from,
        'to'        => $to,
        'tax_start' => $taxStart,
        'tax_end'   => $taxEnd,
        'totals'    => $totals,
        'trainers'  => $byTrainer,
    ]]);
}

jsonError('Method not allowed', 405);
