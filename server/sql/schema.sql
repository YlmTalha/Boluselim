-- schema.sql — Bölüşelim database schema (7 tables)
-- (Bölüşelim veritabanı şeması — 7 tablo)
-- Safe to run more than once: tables are only created when they do not exist yet.
-- (Birden fazla çalıştırılabilir: tablolar sadece yoksa oluşturulur.)
-- Money is always stored as integer cents (kuruş): 1250.00 TL = 125000.
-- (Para her zaman tam sayı kuruş olarak saklanır: 1250,00 TL = 125000.)

-- 1. users: people who use the app (uygulamayı kullanan kişiler)
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(254) NOT NULL,
  password_hash  TEXT,                    -- empty for Google-only accounts (sadece Google hesaplarında boş)
  google_id      VARCHAR(255) UNIQUE,     -- empty for password accounts (şifreli hesaplarda boş)
  account_holder VARCHAR(100),            -- name on the bank account (banka hesabındaki ad soyad)
  iban           CHAR(26),                -- TR + 24 digits (TR + 24 hane)
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- every account needs at least one way to log in (her hesabın en az bir giriş yolu olmalı)
  CONSTRAINT users_login_method CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
);
-- e-mail is unique without caring about upper/lower case (e-posta büyük/küçük harf fark etmeden benzersiz)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email));

-- 2. groups: a house, a trip, an event or something else (ev, seyahat, etkinlik veya diğer)
CREATE TABLE IF NOT EXISTS groups (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  type        VARCHAR(10)  NOT NULL CHECK (type IN ('house', 'trip', 'event', 'other')),
  invite_code CHAR(8)      NOT NULL UNIQUE,  -- other users join with this code (diğerleri bu kodla katılır)
  created_by  INTEGER      NOT NULL REFERENCES users (id),
  is_closed   BOOLEAN      NOT NULL DEFAULT FALSE,  -- a closed group is read-only (kapalı grup salt okunur)
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. group_members: which user is in which group (many-to-many)
-- (hangi kullanıcı hangi grupta — çoka çok ilişki)
CREATE TABLE IF NOT EXISTS group_members (
  group_id  INTEGER     NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  user_id   INTEGER     NOT NULL REFERENCES users (id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)  -- a user can be in a group only once (kullanıcı bir grupta sadece bir kez olabilir)
);

-- 4. expenses: one payment made for the group (grup için yapılmış bir ödeme)
CREATE TABLE IF NOT EXISTS expenses (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_id     INTEGER      NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  description  VARCHAR(100) NOT NULL,
  amount_cents INTEGER      NOT NULL CHECK (amount_cents > 0),
  category     VARCHAR(20)  NOT NULL CHECK (category IN
                 ('bills', 'groceries', 'food', 'transport', 'accommodation', 'tickets', 'other')),
  expense_date DATE         NOT NULL,   -- the real date of the payment (ödemenin gerçek tarihi)
  -- the month this expense counts in ('YYYY-MM'); differs from expense_date for a forgotten
  -- expense added after its month was locked
  -- (harcamanın sayıldığı ay; ayı kilitlendikten sonra eklenen unutulmuş harcamada expense_date'ten farklıdır)
  period       CHAR(7)      NOT NULL CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  paid_by      INTEGER      NOT NULL REFERENCES users (id),  -- who paid (kim ödedi)
  created_by   INTEGER      NOT NULL REFERENCES users (id),  -- who added it; only they can edit (kim ekledi; sadece o düzenleyebilir)
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS expenses_group_period ON expenses (group_id, period);

-- 5. expense_participants: who shares an expense and how much each one owes
-- (harcamayı kimlerin paylaştığı ve her birinin payı)
CREATE TABLE IF NOT EXISTS expense_participants (
  expense_id  INTEGER NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users (id),
  share_cents INTEGER NOT NULL CHECK (share_cents >= 0),
  PRIMARY KEY (expense_id, user_id)
);

-- 6. settlements: the transfers saved when a period is settled (dönem hesaplaşınca kaydedilen transferler)
CREATE TABLE IF NOT EXISTS settlements (
  id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_id     INTEGER     NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  period       VARCHAR(7)  NOT NULL,  -- 'YYYY-MM' for houses, 'all' for other types (evlerde ay, diğerlerinde 'all')
  from_user    INTEGER     NOT NULL REFERENCES users (id),  -- who sends the money (parayı gönderen)
  to_user      INTEGER     NOT NULL REFERENCES users (id),  -- who receives it (parayı alan)
  amount_cents INTEGER     NOT NULL CHECK (amount_cents > 0),
  is_paid      BOOLEAN     NOT NULL DEFAULT FALSE,
  paid_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT settlements_different_users CHECK (from_user <> to_user)  -- nobody pays themselves (kimse kendine ödemez)
);

-- 7. period_locks: settled periods that cannot be changed any more
-- (hesaplaşılmış, artık değiştirilemeyen dönemler)
CREATE TABLE IF NOT EXISTS period_locks (
  group_id  INTEGER     NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  period    VARCHAR(7)  NOT NULL,
  locked_by INTEGER     NOT NULL REFERENCES users (id),
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, period)  -- a period is locked at most once (bir dönem en fazla bir kez kilitlenir)
);
