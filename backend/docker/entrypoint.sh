#!/bin/sh
set -e

# Wait for MySQL, import the schema (idempotent) and make sure the barber account exists.
echo "Waiting for MySQL..."
until php -r 'try { new PDO("mysql:host=".getenv("DB_HOST").";dbname=".getenv("DB_NAME"), getenv("DB_USER"), getenv("DB_PASS")); exit(0);} catch (Throwable $e) { exit(1);}'; do
  sleep 2
done

php -r '
$pdo = new PDO("mysql:host=".getenv("DB_HOST").";dbname=".getenv("DB_NAME").";charset=utf8mb4", getenv("DB_USER"), getenv("DB_PASS"), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec(file_get_contents("/var/www/html/schema.sql"));
echo "Schema ready\n";
'

php bin/migrate-guest-bookings.php
php bin/seed-barber.php || true

exec "$@"
