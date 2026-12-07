SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL,
  location VARCHAR(120) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','barber') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS styles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  category ENUM('fade','classic','afro','beard','creative') NOT NULL,
  description VARCHAR(255) NOT NULL,
  price INT UNSIGNED NOT NULL,
  duration_min SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  emoji VARCHAR(8) NOT NULL DEFAULT '✂️',
  popular TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- "Quality" levels: same haircut, different level of service.
CREATE TABLE IF NOT EXISTS tiers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(40) NOT NULL,
  tagline VARCHAR(120) NOT NULL,
  extra_price INT UNSIGNED NOT NULL DEFAULT 0,
  perks JSON NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  customer_name VARCHAR(80) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  style_id INT UNSIGNED NOT NULL,
  tier_id INT UNSIGNED NOT NULL,
  booking_date DATE NOT NULL,
  booking_time TIME NOT NULL,
  location VARCHAR(120) NOT NULL,
  notes VARCHAR(300) NULL,
  price INT UNSIGNED NOT NULL,
  status ENUM('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  -- Only active bookings occupy a slot; NULL for cancelled/completed lets the slot be reused.
  active_slot VARCHAR(20) GENERATED ALWAYS AS (
    CASE WHEN status IN ('pending','confirmed') THEN CONCAT(booking_date, ' ', booking_time) END
  ) VIRTUAL,
  UNIQUE KEY uniq_active_slot (active_slot),
  KEY idx_user (user_id),
  KEY idx_date (booking_date, status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (style_id) REFERENCES styles(id),
  FOREIGN KEY (tier_id) REFERENCES tiers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  title VARCHAR(120) NOT NULL,
  body VARCHAR(255) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_read (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Seed data (prices in Naira, edit freely) ----------
INSERT IGNORE INTO tiers (slug, name, tagline, extra_price, perks) VALUES
('standard',  'Standard',  'Clean cut, no stress',                         0,    JSON_ARRAY('Fresh haircut','Neck clean-up','Basic styling')),
('premium',   'Premium',   'Sharper lines + the full treatment',           1000, JSON_ARRAY('Everything in Standard','Precision line-up','Hot towel finish','Hair wash')),
('signature', 'Signature', 'VIP chair. Exam-week-main-character energy',   2500, JSON_ARRAY('Everything in Premium','Face scrub & steam','Head & shoulder massage','Styling & cologne finish'));

INSERT IGNORE INTO styles (slug, name, category, description, price, duration_min, emoji, popular) VALUES
('low-cut',        'Low Cut',          'classic',  'Neat, even and low-maintenance. Perfect for lecture days.',         1000, 20, '💈', 0),
('caesar',         'Caesar Cut',       'classic',  'Short, forward-brushed fringe with a crisp edge.',                  1500, 25, '🏛️', 0),
('line-up',        'Line-Up / Shape-Up','classic', 'Razor-sharp hairline and edges. Quick and clean.',                  1000, 15, '📐', 0),
('mid-fade',       'Mid Fade',         'fade',     'Balanced fade that starts mid-head. Safe and stylish.',             2000, 35, '⚡', 1),
('taper-fade',     'Taper Fade',       'fade',     'Gentle taper around the ears and neckline. Campus favourite.',      2000, 35, '🔥', 1),
('skin-fade',      'Skin Fade',        'fade',     'Down to the skin for the sharpest contrast.',                       2500, 40, '🪄', 1),
('burst-fade',     'Burst Fade',       'fade',     'Curved fade around the ear. Pairs great with a textured top.',      3000, 45, '💥', 0),
('afro-shape',     'Afro Shape-Up',    'afro',     'Natural afro, shaped and defined with clean edges.',                2000, 35, '🌀', 0),
('waves',          '360 Waves',        'afro',     'Brush-ready waves with a smooth, even cut.',                        3000, 45, '🌊', 0),
('hair-design',    'Hair Design / Tattoo','creative','Custom lines, patterns and logos cut into the fade.',             3500, 50, '🎨', 0),
('hair-dye',       'Hair Dye / Colour','creative', 'Blonde, ash, or bold. Includes cut and colour.',                    5000, 75, '🌈', 0),
('beard-trim',     'Beard Trim',       'beard',    'Shaped, lined and softened beard.',                                 1000, 15, '🧔', 0),
('cut-and-beard',  'Cut + Beard Combo','beard',    'Any basic cut with a full beard grooming session.',                 2500, 45, '🤝', 1);
