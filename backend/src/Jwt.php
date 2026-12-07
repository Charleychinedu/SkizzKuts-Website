<?php
declare(strict_types=1);

namespace App;

/** Minimal HS256 JWT implementation (no external dependency). */
final class Jwt
{
    private static function secret(): string
    {
        $s = getenv('JWT_SECRET') ?: '';
        if (strlen($s) < 32) {
            throw new \RuntimeException('JWT_SECRET must be set to at least 32 characters.');
        }
        return $s;
    }

    private static function b64(string $d): string
    {
        return rtrim(strtr(base64_encode($d), '+/', '-_'), '=');
    }

    private static function unb64(string $d): string
    {
        return (string) base64_decode(strtr($d, '-_', '+/'));
    }

    public static function encode(array $claims, int $ttl): string
    {
        $now = time();
        $claims += ['iat' => $now, 'exp' => $now + $ttl, 'jti' => bin2hex(random_bytes(12))];
        $h = self::b64(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $p = self::b64(json_encode($claims));
        $sig = self::b64(hash_hmac('sha256', "$h.$p", self::secret(), true));
        return "$h.$p.$sig";
    }

    public static function decode(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$h, $p, $s] = $parts;
        $expected = self::b64(hash_hmac('sha256', "$h.$p", self::secret(), true));
        if (!hash_equals($expected, $s)) {
            return null;
        }
        $claims = json_decode(self::unb64($p), true);
        if (!is_array($claims) || ($claims['exp'] ?? 0) < time()) {
            return null;
        }
        return $claims;
    }
}
