<?php
declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\ApiError;
use App\Controllers\AuthController;
use App\Controllers\BookingController;
use App\Controllers\NotificationController;
use App\Controllers\StyleController;
use App\Http;

Http::cors();

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$path = '/' . trim((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');

/** [method, regex, handler] */
$routes = [
    ['GET',  '#^/api/health$#',                 fn() => Http::json(['ok' => true, 'time' => date('c')])],
    ['POST', '#^/api/auth/login$#',             fn() => AuthController::login()],
    ['GET',  '#^/api/auth/me$#',                fn() => AuthController::me()],
    ['POST', '#^/api/auth/logout$#',            fn() => AuthController::logout()],

    ['GET',  '#^/api/styles$#',                 fn() => StyleController::index()],
    ['PATCH', '#^/api/styles/(\d+)$#',          fn($id) => StyleController::update((int) $id)],

    ['GET',  '#^/api/slots$#',                  fn() => BookingController::slots()],
    ['POST', '#^/api/bookings$#',               fn() => BookingController::create()],

    ['GET',  '#^/api/barber/bookings$#',        fn() => BookingController::barberList()],
    ['POST', '#^/api/barber/bookings/(\d+)/status$#', fn($id) => BookingController::setStatus((int) $id)],

    ['GET',  '#^/api/notifications$#',          fn() => NotificationController::index()],
    ['POST', '#^/api/notifications/read$#',     fn() => NotificationController::readAll()],
];

try {
    $pathMatched = false;
    foreach ($routes as [$m, $regex, $handler]) {
        if (preg_match($regex, $path, $matches)) {
            $pathMatched = true;
            if ($m === $method) {
                array_shift($matches);
                $handler(...$matches);
            }
        }
    }
    throw new ApiError($pathMatched ? 'Method not allowed.' : 'Route not found.', $pathMatched ? 405 : 404);
} catch (ApiError $e) {
    Http::json(['error' => $e->getMessage(), 'errors' => $e->errors], $e->status);
} catch (\Throwable $e) {
    error_log((string) $e);
    Http::json(['error' => 'Something went wrong on our side. Please try again.'], 500);
}
