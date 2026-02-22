<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth_helper.php';

setCORSHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;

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

// Pure-PHP TOTP (RFC 6238)
function base32Decode(string $b32): string {
    static $alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    foreach (str_split(strtoupper($b32)) as $c) {
        $p = strpos($alpha, $c);
        if ($p === false) continue;
        $bits .= str_pad(decbin($p), 5, '0', STR_PAD_LEFT);
    }
    $out = '';
    for ($i = 0; $i + 8 <= strlen($bits); $i += 8)
        $out .= chr(bindec(substr($bits, $i, 8)));
    return $out;
}

function totpCode(string $secret, int $slot): string {
    $key     = base32Decode($secret);
    $counter = pack('N*', 0) . pack('N*', $slot);
    $hash    = hash_hmac('sha1', $counter, $key, true);
    $offset  = ord($hash[19]) & 0x0F;
    $code    = (
        ((ord($hash[$offset])   & 0x7F) << 24) |
        ((ord($hash[$offset+1]) & 0xFF) << 16) |
        ((ord($hash[$offset+2]) & 0xFF) <<  8) |
         (ord($hash[$offset+3]) & 0xFF)
    ) % 1000000;
    return str_pad((string)$code, 6, '0', STR_PAD_LEFT);
}

function verifyTotp(string $secret, string $code, int $window = 1): bool {
    $slot = (int)floor(time() / 30);
    for ($i = -$window; $i <= $window; $i++)
        if (hash_equals(totpCode($secret, $slot + $i), $code)) return true;
    return false;
}

function totpQrUrl(string $secret, string $username): string {
    $label  = 'ZantheBear:' . rawurlencode($username);
    $params = http_build_query([
        'secret'    => $secret,
        'issuer'    => 'ZantheBear',
        'algorithm' => 'SHA1',
        'digits'    => 6,
        'period'    => 30,
    ]);
    $otpUri = "otpauth://totp/{$label}?{$params}";
    return 'https://api.qrserver.com/v1/create-qr-code/?' . http_build_query([
        'size' => '220x220',
        'data' => $otpUri,
        'ecc'  => 'M',
    ]);
}

// Require a valid pending token from auth_pending
function requireTmpToken(PDO $pdo): array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer\s+(.+)$/i', $header, $m)) jsonError('Unauthorised', 401);
    $token = $m[1];
    $stmt = $pdo->prepare(
        'SELECT u.id, u.username, u.type, t.secret AS totp_secret, t.enabled AS totp_enabled
           FROM auth_pending p
           JOIN users u ON u.id = p.user_id
           LEFT JOIN user_totp t ON t.user_id = p.user_id
          WHERE p.token = ? AND p.expires_at > NOW()'
    );
    $stmt->execute([$token]);
    $row = $stmt->fetch();
    if (!$row) jsonError('Invalid or expired 2FA session', 401);
    return [$row, $token];
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

// POST ?action=verify
if ($method === 'POST' && $action === 'verify') {
    $body = json_decode(file_get_contents('php://input'), true);
    $code = trim($body['code'] ?? '');
    if (strlen($code) !== 6) jsonError('Enter the 6-digit code');

    [$user, $tmpToken] = requireTmpToken($pdo);

    if (!$user['totp_secret']) jsonError('2FA not configured');
    if (!verifyTotp($user['totp_secret'], $code)) jsonError('Invalid or expired code', 401);

    if (!$user['totp_enabled'])
        $pdo->prepare('UPDATE user_totp SET enabled = 1 WHERE user_id = ?')->execute([$user['id']]);

    $pdo->prepare('DELETE FROM auth_pending WHERE token = ?')->execute([$tmpToken]);

    $realToken = bin2hex(random_bytes(32));
    $expires   = date('Y-m-d H:i:s', strtotime('+30 days'));
    $pdo->prepare('INSERT INTO user_sessions (user_id, token, expires_at, created_at) VALUES (?,?,?,NOW())')
        ->execute([$user['id'], $realToken, $expires]);

    jsonResponse(['success' => true, 'data' => [
        'id'       => $user['id'],
        'username' => $user['username'],
        'type'     => $user['type'],
        'token'    => $realToken,
    ]]);
}

// GET ?action=admin_generate&userId=X
if ($method === 'GET' && $action === 'admin_generate') {
    $adminUser = requireAuth($pdo);
    requireRole($adminUser, ['admin', 'manager']);

    $userId = (int)($_GET['userId'] ?? 0);
    if (!$userId) jsonError('userId required');

    $stmt = $pdo->prepare('SELECT id, username, type FROM users WHERE id = ? AND is_active = 1');
    $stmt->execute([$userId]);
    $target = $stmt->fetch();
    if (!$target) jsonError('User not found');
    if (!in_array($target['type'], ['admin', 'manager', 'trainer'], true))
        jsonError('2FA is only available for admin/manager/trainer accounts');

    $alpha  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $secret = '';
    for ($i = 0; $i < 16; $i++) $secret .= $alpha[random_int(0, 31)];

    $pdo->prepare(
        'INSERT INTO user_totp (user_id, secret, enabled) VALUES (?,?,0)
         ON DUPLICATE KEY UPDATE secret = VALUES(secret), enabled = 0'
    )->execute([$target['id'], $secret]);

    jsonResponse(['success' => true, 'data' => [
        'qr_url'   => totpQrUrl($secret, $target['username']),
        'secret'   => $secret,
        'username' => $target['username'],
    ]]);
}

jsonError('Unknown action', 400);