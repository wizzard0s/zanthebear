<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError('Method not allowed', 405);

$pdo  = getPDO();
$user = requireAuth($pdo);

$header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
preg_match('/^Bearer\s+(.+)$/i', $header, $m);
$token = $m[1] ?? '';

$del = $pdo->prepare('DELETE FROM user_sessions WHERE token = ?');
$del->execute([$token]);

jsonResponse(['success' => true]);
