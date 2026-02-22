<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo    = getPDO();
$user   = requireAuth($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// Auto-create tables
$pdo->exec("CREATE TABLE IF NOT EXISTS trainer_availability (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trainer_id INT NOT NULL,
    day_of_week ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_active TINYINT(1) DEFAULT 1,
    UNIQUE KEY ux_trainer_day (trainer_id, day_of_week)
)");
$pdo->exec("CREATE TABLE IF NOT EXISTS trainer_special_days (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trainer_id INT NOT NULL,
    special_date DATE NOT NULL,
    is_working TINYINT(1) DEFAULT 0,
    start_time TIME NULL,
    end_time TIME NULL,
    notes VARCHAR(255) DEFAULT '',
    UNIQUE KEY ux_trainer_date (trainer_id, special_date)
)");

$trainerId = $user['type'] === 'trainer' ? $user['id'] : intval($_GET['trainer_id'] ?? $user['id']);

// ── GET weekly schedule ──────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'schedule') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $stmt = $pdo->prepare(
        'SELECT id, day_of_week, start_time, end_time, is_active
           FROM trainer_availability WHERE trainer_id = ?
          ORDER BY FIELD(day_of_week,"Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday")'
    );
    $stmt->execute([$trainerId]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── SAVE / UPDATE a day ──────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'save_day') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $b = json_decode(file_get_contents('php://input'), true);
    $day   = $b['dayOfWeek']  ?? '';
    $start = $b['startTime']  ?? '';
    $end   = $b['endTime']    ?? '';
    if (!$day || !$start || !$end) jsonError('dayOfWeek, startTime and endTime required');
    $stmt = $pdo->prepare(
        'INSERT INTO trainer_availability (trainer_id, day_of_week, start_time, end_time, is_active)
         VALUES (?,?,?,?,1)
         ON DUPLICATE KEY UPDATE start_time=VALUES(start_time), end_time=VALUES(end_time), is_active=1'
    );
    $stmt->execute([$trainerId, $day, $start, $end]);
    jsonResponse(['success' => true]);
}

// ── TOGGLE a day active/inactive ──────────────────────────────────────────────
if ($method === 'POST' && $action === 'toggle_day') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $id   = intval($_GET['id'] ?? 0);
    $b    = json_decode(file_get_contents('php://input'), true);
    $active = isset($b['isActive']) ? (int)$b['isActive'] : null;
    if ($active === null) jsonError('isActive required');
    $pdo->prepare('UPDATE trainer_availability SET is_active=? WHERE id=? AND trainer_id=?')
        ->execute([$active, $id, $trainerId]);
    jsonResponse(['success' => true]);
}

// ── DELETE a day ──────────────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'delete_day') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM trainer_availability WHERE id=? AND trainer_id=?')
        ->execute([$id, $trainerId]);
    jsonResponse(['success' => true]);
}

// ── GET special days ──────────────────────────────────────────────────────────
if ($method === 'GET' && $action === 'special_days') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $stmt = $pdo->prepare(
        'SELECT id, special_date, is_working, start_time, end_time, notes
           FROM trainer_special_days WHERE trainer_id = ?
          ORDER BY special_date ASC'
    );
    $stmt->execute([$trainerId]);
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

// ── SAVE / UPDATE a special day ───────────────────────────────────────────────
if ($method === 'POST' && $action === 'save_special') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $b = json_decode(file_get_contents('php://input'), true);
    $date      = $b['date']      ?? '';
    $isWorking = isset($b['isWorking']) ? (int)$b['isWorking'] : 0;
    $start     = $b['startTime'] ?? null;
    $end       = $b['endTime']   ?? null;
    $notes     = $b['notes']     ?? '';
    if (!$date) jsonError('date required');
    $stmt = $pdo->prepare(
        'INSERT INTO trainer_special_days (trainer_id, special_date, is_working, start_time, end_time, notes)
         VALUES (?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE is_working=VALUES(is_working), start_time=VALUES(start_time), end_time=VALUES(end_time), notes=VALUES(notes)'
    );
    $stmt->execute([$trainerId, $date, $isWorking, $start, $end, $notes]);
    jsonResponse(['success' => true]);
}

// ── DELETE a special day ──────────────────────────────────────────────────────
if ($method === 'POST' && $action === 'delete_special') {
    requireRole($user, ['trainer', 'admin', 'manager']);
    $id = intval($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM trainer_special_days WHERE id=? AND trainer_id=?')
        ->execute([$id, $trainerId]);
    jsonResponse(['success' => true]);
}

jsonError('Not found', 404);
