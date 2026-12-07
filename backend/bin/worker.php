<?php
declare(strict_types=1);

/**
 * Email worker: pops jobs from the Redis list and sends them via SMTP.
 * Run:  php bin/worker.php   (docker-compose runs it as the `worker` service)
 */

require __DIR__ . '/../vendor/autoload.php';

use App\Cache;
use App\Mail;

const MAX_ATTEMPTS = 4;

$running = true;
if (function_exists('pcntl_signal')) {
    pcntl_async_signals(true);
    foreach ([SIGTERM, SIGINT] as $sig) {
        pcntl_signal($sig, function () use (&$running) {
            $running = false;
        });
    }
}

echo "[worker] started\n";

while ($running) {
    $r = Cache::redis();
    if (!$r) {
        echo "[worker] waiting for Redis...\n";
        sleep(3);
        continue;
    }

    try {
        // Prefix is applied by phpredis for BLPOP keys as well.
        $item = $r->blPop([Mail::QUEUE], 5);
    } catch (\Throwable $e) {
        echo "[worker] redis error: {$e->getMessage()}\n";
        sleep(2);
        continue;
    }
    if (!$item) {
        continue; // timeout, loop again so signals are handled
    }

    $job = json_decode($item[1], true);
    if (!is_array($job)) {
        continue;
    }

    try {
        Mail::send($job);
        echo "[worker] sent to {$job['to']}: {$job['subject']}\n";
    } catch (\Throwable $e) {
        $job['attempts'] = ($job['attempts'] ?? 0) + 1;
        echo "[worker] failed ({$job['attempts']}/" . MAX_ATTEMPTS . "): {$e->getMessage()}\n";
        if ($job['attempts'] >= MAX_ATTEMPTS) {
            $r->rPush(Mail::DEAD, json_encode($job));
        } else {
            sleep(min(30, 2 ** $job['attempts'])); // simple backoff
            $r->rPush(Mail::QUEUE, json_encode($job));
        }
    }
}

echo "[worker] stopped\n";
