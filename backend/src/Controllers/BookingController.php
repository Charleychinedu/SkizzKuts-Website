<?php
declare(strict_types=1);

namespace App\Controllers;

use App\ApiError;
use App\Auth;
use App\Cache;
use App\Db;
use App\Http;
use App\Mail;
use App\RateLimit;

final class BookingController
{
    /** Hourly slots, 9am - 7pm. Adjust to the barber's real schedule. */
    public const SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
    private const ACTIVE = "('pending','confirmed')";

    private static function slotsKey(string $date): string
    {
        return 'slots:' . $date;
    }

    private static function validDate(string $date): bool
    {
        $d = \DateTime::createFromFormat('Y-m-d', $date);
        return $d && $d->format('Y-m-d') === $date;
    }

    /** GET /api/slots?date=YYYY-MM-DD  (cached briefly, busted on every booking change) */
    public static function slots(): never
    {
        $date = (string) ($_GET['date'] ?? '');
        if (!self::validDate($date)) throw new ApiError('Pick a valid date.', 422);

        $taken = Cache::remember(self::slotsKey($date), 60, function () use ($date) {
            $rows = Db::all(
                'SELECT TIME_FORMAT(booking_time, "%H:%i") AS t FROM bookings
                 WHERE booking_date = ? AND status IN ' . self::ACTIVE,
                [$date]
            );
            return array_column($rows, 't');
        });

        $now = new \DateTime();
        $today = $now->format('Y-m-d');
        $out = [];
        foreach (self::SLOTS as $slot) {
            $past = $date < $today || ($date === $today && $slot <= $now->format('H:i'));
            $out[] = ['time' => $slot, 'available' => !$past && !in_array($slot, $taken, true)];
        }
        Http::json(['date' => $date, 'slots' => $out]);
    }

    public static function create(): never
    {
        $b = Http::body();

        $styleId = (int) ($b['style_id'] ?? 0);
        $tierId = (int) ($b['tier_id'] ?? 0);
        $date = (string) ($b['date'] ?? '');
        $time = (string) ($b['time'] ?? '');
        $name = trim((string) ($b['name'] ?? ''));
        $phone = trim((string) ($b['phone'] ?? ''));
        $location = trim((string) ($b['location'] ?? ''));
        $notes = trim((string) ($b['notes'] ?? ''));

        $errors = [];
        $style = Db::one('SELECT * FROM styles WHERE id = ? AND is_active = 1', [$styleId]);
        $tier = Db::one('SELECT * FROM tiers WHERE id = ?', [$tierId]);
        if (!$style) $errors['style_id'] = 'Choose a hairstyle.';
        if (!$tier) $errors['tier_id'] = 'Choose a quality level.';
        if (mb_strlen($name) < 2 || mb_strlen($name) > 80) $errors['name'] = 'Enter your name (2-80 characters).';
        if (!preg_match('/^[0-9+\-\s()]{7,20}$/', $phone) || preg_match_all('/[0-9]/', $phone) < 7) {
            $errors['phone'] = 'Enter a valid phone number.';
        }
        if (!self::validDate($date)) {
            $errors['date'] = 'Pick a valid date.';
        } else {
            $today = new \DateTime('today');
            $diff = (int) $today->diff(new \DateTime($date))->format('%r%a');
            if ($diff < 0 || $diff > 30) $errors['date'] = 'Pick a date within the next 30 days.';
        }
        if (!in_array($time, self::SLOTS, true)) $errors['time'] = 'Pick a time slot.';
        if ($location === '' || mb_strlen($location) > 120) $errors['location'] = 'Tell the barber where to find you (hostel / room / spot).';
        if (mb_strlen($notes) > 300) $errors['notes'] = 'Keep notes under 300 characters.';
        if (!$errors && $date === date('Y-m-d') && $time <= date('H:i')) $errors['time'] = 'That time has already passed.';
        if ($errors) throw new ApiError('Please fix the highlighted fields.', 422, $errors);

        RateLimit::hit('book:ip:' . Http::ip(), 60, 3600);
        $phoneDigits = preg_replace('/\D+/', '', $phone);
        RateLimit::hit('book:phone:' . hash('sha256', $phoneDigits), 8, 3600);
        $price = (int) $style['price'] + (int) $tier['extra_price'];

        try {
            Db::run(
                'INSERT INTO bookings (user_id, customer_name, customer_phone, style_id, tier_id, booking_date, booking_time, location, notes, price, status)
                 VALUES (NULL,?,?,?,?,?,?,?,?,?,"pending")',
                [$name, $phone, $styleId, $tierId, $date, $time . ':00', $location, $notes ?: null, $price]
            );
        } catch (\PDOException $e) {
            // Unique key on the active-slot column prevents double booking, even under a race.
            if ($e->getCode() === '23000') throw new ApiError('Sorry, that slot was just taken. Pick another.', 409);
            throw $e;
        }
        $id = Db::insertId();
        Cache::forget(self::slotsKey($date));

        self::notifyNewBooking($id, $name, $phone, $style, $tier, $date, $time, $location, $notes, $price);

        Http::json(['booking' => self::find($id)], 201);
    }

    private static function notifyNewBooking(int $id, string $name, string $phone, array $style, array $tier, string $date, string $time, string $location, string $notes, int $price): void
    {
        $e = fn(string $s) => htmlspecialchars($s, ENT_QUOTES);
        $pretty = (new \DateTime($date))->format('D, j M Y');
        $barbers = Db::all('SELECT id, email FROM users WHERE role = "barber"');

        foreach ($barbers as $barber) {
            Db::run(
                'INSERT INTO notifications (user_id, booking_id, title, body) VALUES (?,?,?,?)',
                [$barber['id'], $id, 'New cut request ✂', "$name ({$phone}) wants a {$style['name']} ({$tier['name']}) on $pretty at $time."]
            );
        }

        $to = getenv('BARBER_EMAIL') ?: ($barbers[0]['email'] ?? null);
        if ($to) {
            $body = '<p><b>' . $e($name) . '</b> just requested a cut.</p>'
                . '<table cellpadding="6" style="border-collapse:collapse">'
                . '<tr><td><b>Style</b></td><td>' . $e($style['name']) . ' (' . $e($tier['name']) . ')</td></tr>'
                . '<tr><td><b>When</b></td><td>' . $e($pretty) . ' at ' . $e($time) . '</td></tr>'
                . '<tr><td><b>Where</b></td><td>' . $e($location) . '</td></tr>'
                . '<tr><td><b>Price</b></td><td>₦' . number_format($price) . '</td></tr>'
                . '<tr><td><b>Phone</b></td><td>' . $e($phone) . '</td></tr>'
                . ($notes !== '' ? '<tr><td><b>Notes</b></td><td>' . $e($notes) . '</td></tr>' : '')
                . '</table><p>Booking reference: FZ-' . $id . '. Open your dashboard to confirm or decline.</p>';
            Mail::queue($to, 'New booking: ' . $name . ' - ' . $style['name'], Mail::layout('New cut request', $body));
        }
    }

    private static function find(int $id): ?array
    {
        return Db::one(self::SELECT . ' WHERE b.id = ?', [$id]);
    }

    private const SELECT = 'SELECT b.id, b.status, b.price, b.location, b.notes,
            DATE_FORMAT(b.booking_date, "%Y-%m-%d") AS date, TIME_FORMAT(b.booking_time, "%H:%i") AS time,
            b.created_at, s.name AS style, s.emoji, t.name AS tier,
            COALESCE(b.customer_name, u.name) AS customer, u.email AS customer_email,
            COALESCE(NULLIF(b.customer_phone, ""), u.phone) AS customer_phone
         FROM bookings b
         JOIN styles s ON s.id = b.style_id
         JOIN tiers t ON t.id = b.tier_id
         LEFT JOIN users u ON u.id = b.user_id';

    // ---------- Barber side ----------

    public static function barberList(): never
    {
        Auth::require('barber');
        $status = $_GET['status'] ?? '';
        $sql = self::SELECT;
        $params = [];
        if (in_array($status, ['pending', 'confirmed', 'completed', 'cancelled'], true)) {
            $sql .= ' WHERE b.status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY b.created_at DESC';
        $rows = Db::all($sql, $params);

        $stats = Db::one(
            'SELECT SUM(status="pending") AS pending, SUM(status="confirmed") AS confirmed,
                    COALESCE(SUM(CASE WHEN status="completed" THEN price END),0) AS earned
             FROM bookings'
        );
        Http::json(['bookings' => $rows, 'stats' => array_map('intval', $stats ?: [])]);
    }

    public static function setStatus(int $id): never
    {
        Auth::require('barber');
        $status = (string) (Http::body()['status'] ?? '');
        $allowed = ['confirmed', 'completed', 'cancelled'];
        if (!in_array($status, $allowed, true)) throw new ApiError('Invalid status.', 422);

        $b = Db::one('SELECT * FROM bookings WHERE id = ?', [$id]);
        if (!$b) throw new ApiError('Booking not found.', 404);
        if (in_array($b['status'], ['completed', 'cancelled'], true)) throw new ApiError('This booking is already closed.', 409);

        Db::run('UPDATE bookings SET status = ? WHERE id = ?', [$status, $id]);
        Cache::forget(self::slotsKey($b['booking_date']));

        $row = self::find($id);
        $msg = [
            'confirmed' => ['Booking confirmed ✅', 'Your barber confirmed your cut. See you then!'],
            'completed' => ['Fresh cut done 💈', 'Hope you love the new look. Book again anytime!'],
            'cancelled' => ['Booking declined', 'Sorry, the barber could not take this slot. Please pick another time.'],
        ][$status];
        if ($b['user_id'] !== null) {
            Db::run('INSERT INTO notifications (user_id, booking_id, title, body) VALUES (?,?,?,?)', [$b['user_id'], $id, $msg[0], $msg[1]]);
            if ($status !== 'completed' && $row['customer_email']) {
                $html = '<p>Hi ' . htmlspecialchars($row['customer'], ENT_QUOTES) . ',</p><p>' . $msg[1] . '</p><p><b>' . htmlspecialchars($row['style'], ENT_QUOTES) . '</b> - ' . htmlspecialchars($row['date']) . ' at ' . htmlspecialchars($row['time']) . '</p>';
                Mail::queue($row['customer_email'], $msg[0], Mail::layout($msg[0], $html));
            }
        }
        Http::json(['booking' => $row]);
    }
}
