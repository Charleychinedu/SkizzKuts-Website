<?php
declare(strict_types=1);

namespace App;

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;

final class Mail
{
    public const QUEUE = 'mail:queue';
    public const DEAD = 'mail:dead';

    /**
     * Push an email onto the Redis queue so the HTTP request returns instantly.
     * The worker (bin/worker.php) does the actual SMTP sending.
     * If Redis is down we send inline so the barber is still notified.
     */
    public static function queue(string $to, string $subject, string $html): void
    {
        $job = ['to' => $to, 'subject' => $subject, 'html' => $html, 'attempts' => 0];
        $r = Cache::redis();
        if ($r) {
            try {
                $r->rPush(self::QUEUE, json_encode($job));
                return;
            } catch (\Throwable) {
            }
        }
        try {
            self::send($job);
        } catch (\Throwable $e) {
            error_log('Mail send failed: ' . $e->getMessage());
        }
    }

    /** @throws MailException */
    public static function send(array $job): void
    {
        $m = new PHPMailer(true);
        $m->isSMTP();
        $m->Host = getenv('SMTP_HOST') ?: 'mailpit';
        $m->Port = (int) (getenv('SMTP_PORT') ?: 1025);
        $user = getenv('SMTP_USER');
        $m->SMTPAuth = (bool) $user;
        if ($user) {
            $m->Username = $user;
            $m->Password = getenv('SMTP_PASS') ?: '';
            $m->SMTPSecure = (getenv('SMTP_SECURE') ?: 'tls');
        } else {
            $m->SMTPAutoTLS = false;
        }
        $m->CharSet = 'UTF-8';
        $m->setFrom(getenv('SMTP_FROM') ?: 'no-reply@skizzkuts.local', getenv('APP_NAME') ?: 'SkizzKuts');
        $m->addAddress($job['to']);
        $m->isHTML(true);
        $m->Subject = $job['subject'];
        $m->Body = $job['html'];
        $m->AltBody = trim(strip_tags(str_replace(['<br>', '</p>'], "\n", $job['html'])));
        $m->send();
    }

    /** Wrap content in a simple branded email layout. */
    public static function layout(string $title, string $bodyHtml): string
    {
        $t = htmlspecialchars($title, ENT_QUOTES);
        return <<<HTML
<div style="font-family:Arial,sans-serif;background:#f6f1e7;padding:24px">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:2px solid #0e0e10">
    <div style="background:#0e0e10;color:#c6ff3d;padding:18px 24px;font-size:22px;font-weight:bold">✂ SkizzKuts</div>
    <div style="padding:24px;color:#0e0e10;line-height:1.5">
      <h2 style="margin:0 0 12px">{$t}</h2>
      {$bodyHtml}
    </div>
  </div>
</div>
HTML;
    }
}
