<?php
declare(strict_types=1);

namespace App;

/**
 * Thin Redis wrapper. If Redis is unreachable the app keeps working
 * (cache misses, no rate limiting) instead of returning 500s.
 */
final class Cache
{
    private static ?\Redis $redis = null;
    private static bool $tried = false;

    public static function redis(): ?\Redis
    {
        if (self::$tried) {
            return self::$redis;
        }
        self::$tried = true;
        if (!class_exists(\Redis::class)) {
            return null;
        }
        try {
            $r = new \Redis();
            $r->connect(getenv('REDIS_HOST') ?: 'redis', (int) (getenv('REDIS_PORT') ?: 6379), 1.5);
            $pass = getenv('REDIS_PASSWORD');
            if ($pass) {
                $r->auth($pass);
            }
            $r->setOption(\Redis::OPT_PREFIX, 'skizzkuts:');
            self::$redis = $r;
        } catch (\Throwable $e) {
            error_log('Redis unavailable: ' . $e->getMessage());
            self::$redis = null;
        }
        return self::$redis;
    }

    /** Return cached JSON value or compute + store it. */
    public static function remember(string $key, int $ttl, callable $compute): mixed
    {
        $r = self::redis();
        if ($r) {
            try {
                $hit = $r->get($key);
                if ($hit !== false) {
                    return json_decode($hit, true);
                }
            } catch (\Throwable) {
            }
        }
        $value = $compute();
        if ($r) {
            try {
                $r->setex($key, $ttl, json_encode($value, JSON_UNESCAPED_UNICODE));
            } catch (\Throwable) {
            }
        }
        return $value;
    }

    public static function forget(string ...$keys): void
    {
        $r = self::redis();
        if (!$r || !$keys) {
            return;
        }
        try {
            $r->del($keys);
        } catch (\Throwable) {
        }
    }

    public static function set(string $key, string $value, int $ttl): void
    {
        try {
            self::redis()?->setex($key, $ttl, $value);
        } catch (\Throwable) {
        }
    }

    public static function has(string $key): bool
    {
        try {
            return (bool) self::redis()?->exists($key);
        } catch (\Throwable) {
            return false;
        }
    }
}
