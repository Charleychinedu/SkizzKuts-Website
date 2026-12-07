<?php
declare(strict_types=1);

namespace App;

final class Auth
{
    public const TTL = 60 * 60 * 24 * 7; // 7 days

    private static ?array $claims = null;

    public static function issue(array $user): string
    {
        return Jwt::encode(['sub' => (int) $user['id'], 'role' => $user['role']], self::TTL);
    }

    /** Current user row (without password) or null. */
    public static function user(): ?array
    {
        $token = Http::bearer();
        if (!$token) {
            return null;
        }
        $claims = Jwt::decode($token);
        if (!$claims || Cache::has('jwt:deny:' . $claims['jti'])) {
            return null;
        }
        self::$claims = $claims;
        $user = Db::one(
            'SELECT id, name, email, phone, location, role, created_at FROM users WHERE id = ?',
            [$claims['sub']]
        );
        return $user && $user['role'] === 'barber' ? $user : null;
    }

    public static function require(?string $role = null): array
    {
        $user = self::user();
        if (!$user) {
            throw new ApiError('Please log in to continue.', 401);
        }
        if ($role !== null && $user['role'] !== $role) {
            throw new ApiError('You do not have access to this.', 403);
        }
        return $user;
    }

    /** Revoke the current token via a Redis deny-list that expires with the token. */
    public static function revoke(): void
    {
        if (self::$claims) {
            $ttl = max(1, (int) self::$claims['exp'] - time());
            Cache::set('jwt:deny:' . self::$claims['jti'], '1', $ttl);
        }
    }
}
