<?php
declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Db;

$pdo = Db::pdo();
$columns = [];
foreach (Db::all('SHOW COLUMNS FROM bookings') as $column) {
    $columns[$column['Field']] = $column;
}

if (!isset($columns['customer_name'])) {
    $pdo->exec('ALTER TABLE bookings ADD customer_name VARCHAR(80) NULL AFTER user_id');
}
if (!isset($columns['customer_phone'])) {
    $pdo->exec('ALTER TABLE bookings ADD customer_phone VARCHAR(20) NULL AFTER customer_name');
}
if (($columns['user_id']['Null'] ?? 'YES') === 'NO') {
    $pdo->exec('ALTER TABLE bookings MODIFY user_id INT UNSIGNED NULL');
}

$pdo->exec(
    'UPDATE bookings b
     LEFT JOIN users u ON u.id = b.user_id
     SET b.customer_name = COALESCE(b.customer_name, u.name, "Guest"),
         b.customer_phone = COALESCE(b.customer_phone, u.phone, "")
     WHERE b.customer_name IS NULL OR b.customer_phone IS NULL'
);

$columns = [];
foreach (Db::all('SHOW COLUMNS FROM bookings') as $column) {
    $columns[$column['Field']] = $column;
}
if (($columns['customer_name']['Null'] ?? 'NO') === 'YES') {
    $pdo->exec('ALTER TABLE bookings MODIFY customer_name VARCHAR(80) NOT NULL');
}
if (($columns['customer_phone']['Null'] ?? 'NO') === 'YES') {
    $pdo->exec('ALTER TABLE bookings MODIFY customer_phone VARCHAR(20) NOT NULL');
}
