<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

$pdo  = getPDO();
$user = requireAuth($pdo);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT id, username, email FROM users WHERE type = 'trainer' AND is_active = 1 ORDER BY username");
    jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
}

jsonError('Method not allowed', 405);
