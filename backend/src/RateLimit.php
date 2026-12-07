<?php
declare(strict_types=1);

namespace App;

final class RateLimit
{
    /** Fixed-window limiter backed by Redis INCR + EXPIRE. */
    public static function hit(string $bucket, int $max, int $windowSeconds): void
    {
        $r = Cache::redis();
        if (!$r) {
            return;
        }
        try {
            $key = 'rl:' . $bucket;
            $count = $r->incr($key);
            if ($count === 1) {
                $r->expire($key, $windowSeconds);
            }
            if ($count > $max) {
                $ttl = max(1, (int) $r->ttl($key));
                header('Retry-After: ' . $ttl);
                throw new ApiError("Too many attempts. Try again in {$ttl}s.", 429);
            }
        } catch (ApiError $e) {
            throw $e;
        } catch (\Throwable) {
            // Fail open if Redis hiccups.
        }
    }

    public static function clear(string $bucket): void
    {
        Cache::forget('rl:' . $bucket);
    }
}
