// Postgres via postgres.js. Works with Supabase's connection pooler
// (transaction mode, port 6543), Neon, or any Postgres connection string.
// On Vercel: set DATABASE_URL to your Supabase pooler URL.

const postgres = require("postgres");

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.warn("⚠ DATABASE_URL not set — every DB call will fail. Set it to your Supabase pooler connection string.");
}

// Serverless-friendly config: one connection per invocation, short timeouts.
// Supabase requires SSL; DATABASE_SSL=disable is for a local Postgres only.
const sql = DATABASE_URL
  ? postgres(DATABASE_URL, {
      ssl: process.env.DATABASE_SSL === "disable" ? false : "require",
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false, // required for Supabase transaction-mode pooler
      onnotice: () => {}, // skip "already exists, skipping" notices from schema setup
    })
  : null;

// Convert `?` placeholders (SQLite style) to `$1, $2, ...` (Postgres style)
// so we don't have to rewrite every query.
function convertPlaceholders(sqlText) {
  let n = 0;
  return sqlText.replace(/\?/g, () => `$${++n}`);
}

async function query(sqlText, params = []) {
  if (!sql) throw new Error("Database not configured (DATABASE_URL missing)");
  const converted = convertPlaceholders(sqlText);
  // postgres.js returns a Result that's array-like; normalise to a plain array.
  const rows = await sql.unsafe(converted, params);
  return Array.from(rows);
}

// Idempotent schema migrations. Called once per cold-start on Vercel.
let initDone = false;
let initPromise = null;

async function initDb() {
  if (initDone) return;
  if (initPromise) return initPromise;
  if (!sql) throw new Error("DATABASE_URL not set");

  initPromise = (async () => {
    // ─── Review-system tables ───────────────────────────────────────
    await query(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sku TEXT UNIQUE,
        image_url TEXT,
        category TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        customer_email TEXT NOT NULL,
        customer_name TEXT,
        order_date TEXT NOT NULL,
        delivered_date TEXT,
        status TEXT DEFAULT 'delivered',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        quantity INTEGER DEFAULT 1
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS review_tokens (
        id SERIAL PRIMARY KEY,
        token TEXT UNIQUE NOT NULL,
        order_id TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id SERIAL PRIMARY KEY,
        product_id TEXT NOT NULL,
        order_id TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_name TEXT,
        rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
        title TEXT,
        comment TEXT,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_tokens_token ON review_tokens(token)`);

    // ─── Würthle game tables ────────────────────────────────────────
    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_users (
        customer_number TEXT PRIMARY KEY,
        name TEXT,
        password_hash TEXT,
        failed_logins INTEGER DEFAULT 0,
        locked_until TIMESTAMPTZ,
        streak INTEGER DEFAULT 0,
        max_streak INTEGER DEFAULT 0,
        played INTEGER DEFAULT 0,
        wins INTEGER DEFAULT 0,
        distribution TEXT DEFAULT '[0,0,0,0,0]',
        balance INTEGER DEFAULT 0,
        last_played_date TEXT,
        leaderboard_opt_in INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_puzzles (
        date TEXT PRIMARY KEY,
        puzzle_no INTEGER NOT NULL,
        answer TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_attempts (
        id SERIAL PRIMARY KEY,
        customer_number TEXT NOT NULL,
        puzzle_date TEXT NOT NULL,
        attempt_no INTEGER NOT NULL,
        guess TEXT NOT NULL,
        result TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_results (
        customer_number TEXT NOT NULL,
        puzzle_date TEXT NOT NULL,
        won INTEGER NOT NULL,
        attempts INTEGER NOT NULL,
        points_earned INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (customer_number, puzzle_date)
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_vouchers (
        id SERIAL PRIMARY KEY,
        customer_number TEXT NOT NULL,
        code TEXT UNIQUE NOT NULL,
        value INTEGER NOT NULL,
        cost INTEGER NOT NULL,
        expires_at TEXT NOT NULL,
        redeemed INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_activity (
        id SERIAL PRIMARY KEY,
        customer_number TEXT NOT NULL,
        label TEXT NOT NULL,
        amount INTEGER NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Tables created before customer-number sign-in were keyed by email.
    // Rename those columns in place (keeps any rows) instead of dropping.
    await query(`
      DO $$
      DECLARE t TEXT;
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = current_schema() AND table_name = 'wurthle_users' AND column_name = 'email') THEN
          ALTER TABLE wurthle_users RENAME COLUMN email TO customer_number;
        END IF;
        FOREACH t IN ARRAY ARRAY['wurthle_attempts','wurthle_results','wurthle_vouchers','wurthle_activity'] LOOP
          IF EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = current_schema() AND table_name = t AND column_name = 'user_email') THEN
            EXECUTE format('ALTER TABLE %I RENAME COLUMN user_email TO customer_number', t);
          END IF;
        END LOOP;
      END $$;
    `);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS password_hash TEXT`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS failed_logins INTEGER DEFAULT 0`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS must_change_password INTEGER DEFAULT 0`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS leaderboard_opt_in_at TIMESTAMPTZ`);
    await query(`ALTER TABLE wurthle_users ADD COLUMN IF NOT EXISTS is_test INTEGER DEFAULT 0`);

    // Badges (see wurthle-badges.js)
    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_badges (
        customer_number TEXT NOT NULL,
        badge TEXT NOT NULL,
        month TEXT NOT NULL,
        points_at_unlock INTEGER,
        unlocked_at TIMESTAMPTZ DEFAULT NOW(),
        code TEXT,
        code_at TIMESTAMPTZ,
        seen_at TIMESTAMPTZ,
        PRIMARY KEY (customer_number, badge)
      )
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_reward_codes (
        id SERIAL PRIMARY KEY,
        reward TEXT NOT NULL,
        pool TEXT NOT NULL DEFAULT '',
        code TEXT NOT NULL,
        shared INTEGER NOT NULL DEFAULT 0,
        assigned_to TEXT,
        assigned_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_w_reward_code ON wurthle_reward_codes(reward, pool, code)`);
    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_gifts (
        month TEXT PRIMARY KEY,
        description TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS wurthle_podium (
        month TEXT NOT NULL,
        place INTEGER NOT NULL,
        customer_number TEXT NOT NULL,
        points INTEGER NOT NULL,
        seen_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        PRIMARY KEY (month, place)
      )
    `);

    await query(`CREATE INDEX IF NOT EXISTS idx_w_attempts ON wurthle_attempts(customer_number, puzzle_date)`);
    // One row per attempt slot, so parallel guesses can't exceed the limit.
    // Drop any duplicate slots left from before this index existed.
    await query(`
      DELETE FROM wurthle_attempts a USING wurthle_attempts b
      WHERE a.customer_number = b.customer_number AND a.puzzle_date = b.puzzle_date
        AND a.attempt_no = b.attempt_no AND a.id > b.id
    `);
    await query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_w_attempt_slot ON wurthle_attempts(customer_number, puzzle_date, attempt_no)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_w_activity ON wurthle_activity(customer_number)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_w_vouchers ON wurthle_vouchers(customer_number)`);

    initDone = true;
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

module.exports = { query, initDb };
