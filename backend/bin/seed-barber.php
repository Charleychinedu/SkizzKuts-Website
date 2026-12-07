<?php
declare(strict_types=1);

/**
 * Creates (or updates the password of) the barber account.
 *   php bin/seed-barber.php "Name" email@example.com "Password123"
 * With no arguments it uses BARBER_NAME / BARBER_EMAIL / BARBER_PASSWORD env vars.
 */

require __DIR__ . '/../vendor/autoload.php';

use App\Db;

$name = $argv[1] ?? getenv('BARBER_NAME') ?: 'Coach Cuts';
$email = strtolower($argv[2] ?? getenv('BARBER_EMAIL') ?: '');
$password = $argv[3] ?? getenv('BARBER_PASSWORD') ?: '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
    fwrite(STDERR, "Usage: php bin/seed-barber.php \"Name\" email password(8+ chars)\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$existing = Db::one('SELECT id FROM users WHERE email = ?', [$email]);
if ($existing) {
    Db::run('UPDATE users SET name = ?, password_hash = ?, role = "barber" WHERE id = ?', [$name, $hash, $existing['id']]);
    echo "Updated barber account $email\n";
} else {
    Db::run('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,"barber")', [$name, $email, $hash]);
    echo "Created barber account $email\n";
}
