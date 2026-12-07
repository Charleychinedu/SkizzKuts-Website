<?php
declare(strict_types=1);

namespace App\Controllers;

use App\ApiError;
use App\Auth;
use App\Cache;
use App\Db;
use App\Http;

final class StyleController
{
    public const CACHE_KEY = 'catalog:v1';

    /** Public catalog: hairstyles + quality tiers. Cached in Redis for 10 minutes. */
    public static function index(): never
    {
        $data = Cache::remember(self::CACHE_KEY, 600, function () {
            $styles = Db::all(
                'SELECT id, slug, name, category, description, price, duration_min, emoji, popular
                 FROM styles WHERE is_active = 1 ORDER BY popular DESC, price ASC'
            );
            foreach ($styles as &$s) {
                $s['id'] = (int) $s['id'];
                $s['price'] = (int) $s['price'];
                $s['duration_min'] = (int) $s['duration_min'];
                $s['popular'] = (bool) $s['popular'];
            }
            $tiers = Db::all('SELECT id, slug, name, tagline, extra_price, perks FROM tiers ORDER BY extra_price ASC');
            foreach ($tiers as &$t) {
                $t['id'] = (int) $t['id'];
                $t['extra_price'] = (int) $t['extra_price'];
                $t['perks'] = json_decode($t['perks'], true) ?: [];
            }
            return ['styles' => $styles, 'tiers' => $tiers];
        });
        header('Cache-Control: public, max-age=60');
        Http::json($data);
    }

    /** Barber-only: change price / visibility. Busts the Redis catalog cache. */
    public static function update(int $id): never
    {
        Auth::require('barber');
        $b = Http::body();
        $style = Db::one('SELECT id FROM styles WHERE id = ?', [$id]);
        if (!$style) throw new ApiError('Style not found.', 404);

        $sets = [];
        $params = [];
        if (isset($b['price'])) {
            $price = (int) $b['price'];
            if ($price < 0 || $price > 1_000_000) throw new ApiError('Invalid price.', 422);
            $sets[] = 'price = ?';
            $params[] = $price;
        }
        if (isset($b['is_active'])) {
            $sets[] = 'is_active = ?';
            $params[] = $b['is_active'] ? 1 : 0;
        }
        if (!$sets) throw new ApiError('Nothing to update.', 422);

        $params[] = $id;
        Db::run('UPDATE styles SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
        Cache::forget(self::CACHE_KEY);
        Http::json(['ok' => true]);
    }
}
