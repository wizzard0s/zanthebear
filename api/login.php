<?php
require_once __DIR__ . '/config.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError('Method not allowed', 405);

$body     = json_decode(file_get_contents('php://input'), true);
$username = trim($body['username'] ?? '');
$password = $body['password'] ?? '';

if (!$username || !$password) jsonError('Username and password required');

$pdo = getPDO();

// Ensure dedicated 2FA tables (CREATE IF NOT EXISTS -- always permitted on shared hosting)
$pdo->exec("
    CREATE TABLE IF NOT EXISTS user_totp (
        user_id     INT          NOT NULL PRIMARY KEY,
        secret      VARCHAR(64)  NOT NULL,
        enabled     TINYINT(1)   NOT NULL DEFAULT 0,
        updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
");
$pdo->exec("
    CREATE TABLE IF NOT EXISTS auth_pending (
        token       VARCHAR(64)  NOT NULL PRIMARY KEY,
        user_id     INT          NOT NULL,
        expires_at  DATETIME     NOT NULL,
        created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
");

// Fetch user with TOTP status via LEFT JOIN
$stmt = $pdo->prepare(
    'SELECT u.id, u.username, u.email, u.type, u.password_hash, u.is_active,
            t.secret AS totp_secret, t.enabled AS totp_enabled
       FROM users u
       LEFT JOIN user_totp t ON t.user_id = u.id
      WHERE u.username = ?'
);
$stmt->execute([$username]);
$user = $stmt->fetch();

if (!$user || !$user['is_active'] || !password_verify($password, $user['password_hash'])) {
    jsonError('Invalid credentials', 401);
}

// Roles that require 2FA
$needs2fa = in_array($user['type'], ['admin', 'manager', 'trainer'], true);

if (!$needs2fa) {
    // Standard login -- no 2FA
    $token   = bin2hex(random_bytes(32));
    $expires = date('Y-m-d H:i:s', strtotime('+30 days'));
    $pdo->prepare('INSERT INTO user_sessions (user_id, token, expires_at, created_at) VALUES (?,?,?,NOW())')
        ->execute([$user['id'], $token, $expires]);
    jsonResponse(['success' => true, 'data' => [
        'id'       => $user['id'],
        'username' => $user['username'],
        'email'    => $user['email'],
        'type'     => $user['type'],
        'token'    => $token,
    ]]);
}

// 2FA required: issue short-lived pending token (10 min)
$tmpToken = bin2hex(random_bytes(32));
$tmpExp   = date('Y-m-d H:i:s', strtotime('+10 minutes'));
// Clean up old pending tokens for this user
$pdo->prepare('DELETE FROM auth_pending WHERE user_id = ? OR expires_at < NOW()')->execute([$user['id']]);
$pdo->prepare('INSERT INTO auth_pending (token, user_id, expires_at) VALUES (?,?,?)')->execute([$tmpToken, $user['id'], $tmpExp]);

$userData = ['id' => $user['id'], 'username' => $user['username'], 'type' => $user['type']];

if (!$user['totp_secret'] || !$user['totp_enabled']) {
    // No TOTP set up yet -- generate secret and return QR
    $secret = $user['totp_secret'];
    if (!$secret) {
        $alpha  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $secret = '';
        for ($i = 0; $i < 16; $i++) $secret .= $alpha[random_int(0, 31)];
        $pdo->prepare('INSERT INTO user_totp (user_id, secret, enabled) VALUES (?,?,0) ON DUPLICATE KEY UPDATE secret=VALUES(secret), enabled=0')
            ->execute([$user['id'], $secret]);
    }
    $label  = 'ZantheBear:' . rawurlencode($user['username']);
    $params = http_build_query(['secret' => $secret, 'issuer' => 'ZantheBear', 'algorithm' => 'SHA1', 'digits' => 6, 'period' => 30]);
    $otpUri = "otpauth://totp/{$label}?{$params}";
    $qr     = 'https://api.qrserver.com/v1/create-qr-code/?' . http_build_query([
        'size' => '220x220',
        'data' => $otpUri,
        'ecc'  => 'M',
    ]);
    jsonResponse(['success' => true, 'status' => 'needs_setup', 'tmp_token' => $tmpToken, 'qr_url' => $qr, 'secret' => $secret, 'data' => $userData]);
}

// Has confirmed 2FA -- ask for code only
jsonResponse(['success' => true, 'status' => 'needs_2fa', 'tmp_token' => $tmpToken, 'data' => $userData]);
