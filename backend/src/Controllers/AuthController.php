<?php
declare(strict_types=1);

namespace App\Controllers;

use App\ApiError;
use App\Auth;
use App\Db;
use App\Http;
use App\RateLimit;

final class AuthController
{
    public static function login(): never
    {
        $b = Http::body();
        $email = strtolower(trim((string) ($b['email'] ?? '')));
        $password = (string) ($b['password'] ?? '');

        $bucket = 'login:' . Http::ip() . ':' . $email;
        RateLimit::hit($bucket, 6, 300);

        $row = Db::one('SELECT * FROM users WHERE email = ?', [$email]);
        if (!$row || $row['role'] !== 'barber' || !password_verify($password, $row['password_hash'])) {
            throw new ApiError('Wrong email or password.', 401);
        }
        RateLimit::clear($bucket);

        unset($row['password_hash']);
        Http::json(['token' => Auth::issue($row), 'user' => $row]);
    }

    public static function me(): never
    {
        Http::json(['user' => Auth::require()]);
    }

    public static function logout(): never
    {
        Auth::user();
        Auth::revoke();
        Http::json(['ok' => true]);
    }
}
