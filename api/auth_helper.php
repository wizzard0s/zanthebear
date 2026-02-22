<?php
require_once __DIR__ . '/config.php';

/**
 * Validate the Authorization: Bearer <token> header.
 * Returns the user row on success; calls jsonError(401) on failure.
 */
function requireAuth(PDO $pdo): array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer\s+(.+)$/i', $header, $m)) {
        jsonError('Unauthorised', 401);
    }
    $token = $m[1];
    // Reject tokens that are in auth_pending (2FA not yet completed)
    try {
        $chk = $pdo->prepare('SELECT user_id FROM auth_pending WHERE token = ?');
        $chk->execute([$token]);
        if ($chk->fetch()) jsonError('Unauthorised', 401);
    } catch (Throwable $e) { /* table may not exist yet — ignore */ }
    $stmt = $pdo->prepare(
        'SELECT u.id, u.username, u.email, u.type, u.is_active
           FROM users u
           JOIN user_sessions s ON s.user_id = u.id
          WHERE s.token = ? AND (s.expires_at IS NULL OR s.expires_at > NOW())'
    );
    $stmt->execute([$token]);
    $user = $stmt->fetch();
    if (!$user || !$user['is_active']) {
        jsonError('Unauthorised', 401);
    }
    return $user;
}

/**
 * Returns true if the user has one of the given roles, false otherwise.
 */
function hasRole(array $user, array $roles): bool {
    return in_array($user['type'], $roles, true);
}

/**
 * Requires the authenticated user to have one of the given roles.
 * Calls jsonError(403) otherwise.
 */
function requireRole(array $user, array $roles): void {
    if (!hasRole($user, $roles)) {
        jsonError('Forbidden', 403);
    }
}
