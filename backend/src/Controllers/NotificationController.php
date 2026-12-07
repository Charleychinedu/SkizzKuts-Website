<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Db;
use App\Http;

final class NotificationController
{
    public static function index(): never
    {
        $user = Auth::require();
        $rows = Db::all(
            'SELECT id, title, body, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30',
            [$user['id']]
        );
        foreach ($rows as &$r) {
            $r['is_read'] = (bool) $r['is_read'];
        }
        $unread = (int) (Db::one('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND is_read = 0', [$user['id']])['c'] ?? 0);
        Http::json(['notifications' => $rows, 'unread' => $unread]);
    }

    public static function readAll(): never
    {
        $user = Auth::require();
        Db::run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [$user['id']]);
        Http::json(['ok' => true]);
    }
}
