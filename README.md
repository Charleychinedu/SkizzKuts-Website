# SkizzKuts: campus barber website

React (Vite) frontend + PHP 8 REST API + MySQL + Redis.

## Run it (Docker, easiest)

```bash
cp .env.example .env        # then set JWT_SECRET, BARBER_EMAIL, BARBER_PASSWORD
docker compose up --build
```

| What                | URL                    |
|---------------------|------------------------|
| Website             | http://localhost:5173  |
| API                 | http://localhost:8080/api/health |
| Test inbox (Mailpit)| http://localhost:8025  |

The barber account is created automatically from `BARBER_*` in `.env`. Use **Barber login** to open the protected **Barber desk**.
Customers do not need an account: they can browse the menu and submit a booking with their name, phone number, apartment/location, date, time, and an optional note. The page displays a booking reference after submission; the barber confirms requests from the dashboard.

## What is in it

- **Welcome experience**: animated splash, spinning barber pole, "drag the fade" toy, scrolling ticker, "find your cut" quiz.
- **Menu**: 13 hairstyles across Fades, Classics, Afro & waves, Creative and Beard, each at 3 quality levels
  (Standard, Premium, Signature). Prices are in the `styles` / `tiers` tables in `backend/schema.sql` (in Naira), and the barber can edit style prices from his dashboard.
- **Barber access**: private barber login (JWT, passwords hashed with `password_hash`); log out revokes the token in Redis.
- **Booking**: customers choose a style, quality, day, live free time slot, apartment/location, and provide their name and phone number. Double-booking is blocked by a unique DB key.
- **Booking history**: the barber dashboard lists requests and past bookings, with status filters and customer contact details.
- **Barber notification**: each new request appears in the barber dashboard and is emailed to the barber (queued in Redis, sent by the `worker` container). Customers receive an on-screen booking reference; SMS/email delivery is not configured.

## How Redis is used

| Purpose            | Key / structure                    |
|--------------------|------------------------------------|
| Catalog cache      | `catalog:v1` (10 min, busted when the barber edits prices) |
| Free-slot cache    | `slots:YYYY-MM-DD` (60 s, busted on every booking change) |
| Rate limiting      | `rl:login:*`, `rl:book:*` |
| Token revocation   | `jwt:deny:<jti>` (expires with the token) |
| Email queue        | list `mail:queue`, failed jobs go to `mail:dead` after 4 tries |

If Redis is down the API keeps working (no caching or rate limiting, emails are sent inline).

## Real emails

Edit `.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
SMTP_SECURE=tls
SMTP_FROM=you@gmail.com
```

then `docker compose up -d --build api worker`.

## Without Docker

Backend: PHP 8.1+ with `pdo_mysql` and `redis` extensions, MySQL 8, Redis.

```bash
cd backend && composer install
mysql -u root -p skizzkuts < schema.sql
php bin/migrate-guest-bookings.php
php bin/seed-barber.php "Coach Cuts" barber@example.com "StrongPass123"
php -S localhost:8080 -t public public/index.php     # export the env vars from .env first
php bin/worker.php                                   # in another terminal
```

Frontend: `cd frontend && npm install && npm run dev`.

## API summary

```
POST /api/auth/login | logout              GET /api/auth/me
GET  /api/styles                              PATCH /api/styles/:id        (barber)
GET  /api/slots?date=YYYY-MM-DD
POST /api/bookings
GET  /api/barber/bookings?status=             POST /api/barber/bookings/:id/status   (barber)
GET  /api/notifications                       POST /api/notifications/read          (barber)
```

## Before going live

Serve over HTTPS, set a strong `JWT_SECRET`, change the barber password, set `FRONTEND_ORIGIN` to your real domain,
and build the frontend with `npm run build` (serve `frontend/dist`, proxy `/api` to PHP).

For Netlify, deploy `frontend/`. If the PHP API is hosted separately, set the frontend build variable `VITE_API_URL` to its public base URL ending in `/api` (for example, `https://api.example.com/api`); the frontend defaults to `/api` only when the API is on the same origin. Set `FRONTEND_ORIGIN` on the API host to the deployed website origin for CORS. Keep backend settings and credentials such as `JWT_SECRET`, database credentials, barber credentials, and SMTP settings on the API host, not in the frontend site's Netlify environment. `VITE_API_URL` is public and must not contain credentials. The root `.env` is local-only and must not be committed. The frontend's `netlify.toml` excludes only the non-secret `APP_NAME` and `DB_NAME` identifiers from secret scanning.
