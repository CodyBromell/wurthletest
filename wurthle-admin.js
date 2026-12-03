// Würthle admin API — mounted at /api/wurthle/admin.
// Access is a single shared ADMIN_PASSWORD (env var, 12+ characters).

const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { query } = require("./db");
const { SECRET } = require("./tokens");
const { hashPassword, generateTemporaryPassword } = require("./passwords");
const { buildDailyReport } = require("./wurthle-report");
const { isDoublePointsDay, nextDoublePointsDay } = require("./wurthle");
const badges = require("./wurthle-badges");

const router = express.Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const CAMPAIGN_START = process.env.CAMPAIGN_START || "2026-11-01";
const CAMPAIGN_END = process.env.CAMPAIGN_END || "2026-11-30";

function sameSecret(a, b) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Admin sign-in required" });
  try {
    const decoded = jwt.verify(token, SECRET);
    if (decoded.wurthleAdmin !== 1) return res.status(401).json({ error: "Admin sign-in required" });
    next();
  } catch (err) {
    return res.status(401).json({ error: "Admin session expired" });
  }
}

// ─── POST /api/wurthle/admin/login ──────────────────────────────────
router.post("/login", async (req, res) => {
  if (ADMIN_PASSWORD.length < 12) {
    return res.status(503).json({ error: "Admin access isn't set up yet. Add ADMIN_PASSWORD (12+ characters) in Vercel and redeploy." });
  }
  const password = String(req.body.password || "");
  if (!sameSecret(password, ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return res.status(401).json({ error: "Incorrect admin password." });
  }
  const token = jwt.sign({ wurthleAdmin: 1 }, SECRET, { expiresIn: "8h" });
  res.json({ token });
});

const PLAYER_COLUMNS = `
  u.customer_number, u.name, u.created_at, u.last_login_at, u.last_played_date,
  u.played, u.wins, u.balance, u.leaderboard_opt_in, u.leaderboard_opt_in_at,
  CASE WHEN u.last_played_date >= to_char((NOW() AT TIME ZONE 'UTC')::date - 1, 'YYYY-MM-DD')
       THEN u.streak ELSE 0 END AS streak,
  u.must_change_password, u.locked_until, (u.password_hash IS NOT NULL) AS has_password,
  COALESCE(u.is_test, 0) AS is_test,
  COALESCE((SELECT SUM(r.points_earned) FROM wurthle_results r
            WHERE r.customer_number = u.customer_number
              AND r.puzzle_date BETWEEN ? AND ?), 0)::int AS campaign_points`;

function likePattern(q) {
  return "%" + q.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
}

async function findPlayers(search, limit) {
  const q = String(search || "").trim();
  return query(
    `SELECT ${PLAYER_COLUMNS}
     FROM wurthle_users u
     WHERE (? = '' OR u.customer_number ILIKE ? OR u.name ILIKE ?)
     ORDER BY u.created_at DESC
     ${limit ? "LIMIT " + Number(limit) : ""}`,
    [CAMPAIGN_START, CAMPAIGN_END, q, likePattern(q), likePattern(q)]
  );
}

function playerStatus(p) {
  if (!p.has_password) return "No password";
  if (p.locked_until && new Date(p.locked_until) > new Date()) return "Locked";
  if (p.must_change_password) return "Temporary password";
  return "Active";
}

// ─── GET /api/wurthle/admin/players?q= ──────────────────────────────
router.get("/players", requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [summary] = await query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW()))::int AS today,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS week,
         COUNT(*) FILTER (WHERE last_played_date = ?)::int AS played_today,
         COUNT(*) FILTER (WHERE leaderboard_opt_in = 1)::int AS opted_in
       FROM wurthle_users
       WHERE COALESCE(is_test, 0) = 0`,
      [today]
    );
    const players = (await findPlayers(req.query.q, 500)).map((p) => ({ ...p, status: playerStatus(p) }));
    res.json({ summary, players, campaign: { start: CAMPAIGN_START, end: CAMPAIGN_END } });
  } catch (err) {
    console.error("admin/players error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/admin/players.csv ─────────────────────────────
function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

router.get("/players.csv", requireAdmin, async (req, res) => {
  try {
    const players = await findPlayers("", null);
    const header = ["customer_number", "name", "signed_up", "last_sign_in", "last_played", "played", "wins",
      "streak", "balance", "november_points", "leaderboard_opt_in", "opted_in_at", "status", "test_account"];
    const rows = players.map((p) => [p.customer_number, p.name, p.created_at, p.last_login_at, p.last_played_date,
      p.played, p.wins, p.streak, p.balance, p.campaign_points, p.leaderboard_opt_in ? "yes" : "no",
      p.leaderboard_opt_in_at, playerStatus(p), p.is_test ? "yes" : "no"].map(csvCell).join(","));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="wurthle-players-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send("﻿" + [header.join(","), ...rows].join("\n"));
  } catch (err) {
    console.error("admin/players.csv error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/admin/players/:customerNumber/reset-password ─
router.post("/players/:customerNumber/reset-password", requireAdmin, async (req, res) => {
  try {
    const customerNumber = String(req.params.customerNumber || "");
    const temporaryPassword = generateTemporaryPassword();
    const updated = await query(
      `UPDATE wurthle_users
       SET password_hash = ?, must_change_password = 1, failed_logins = 0, locked_until = NULL
       WHERE customer_number = ?
       RETURNING customer_number, name`,
      [await hashPassword(temporaryPassword), customerNumber]
    );
    if (!updated.length) return res.status(404).json({ error: "No player with that customer number." });
    console.log(`[admin] password reset for customer ${customerNumber}`);
    res.json({ customerNumber, name: updated[0].name, temporaryPassword });
  } catch (err) {
    console.error("admin/reset-password error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/admin/players/:customerNumber/test ──────────
// Marks a staff/test account so the daily report leaves it out.
router.post("/players/:customerNumber/test", requireAdmin, async (req, res) => {
  try {
    const isTest = req.body && req.body.isTest === true ? 1 : 0;
    const updated = await query(
      `UPDATE wurthle_users SET is_test = ? WHERE customer_number = ? RETURNING customer_number`,
      [isTest, String(req.params.customerNumber || "")]
    );
    if (!updated.length) return res.status(404).json({ error: "No player with that customer number." });
    res.json({ customerNumber: updated[0].customer_number, isTest: !!isTest });
  } catch (err) {
    console.error("admin/test-flag error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/admin/daily ───────────────────────────────────
// Live numbers for the dashboard's Daily report tab. No customer numbers
// are returned. Test accounts are left out.
router.get("/daily", requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    // One query at a time: the Supabase transaction pooler can stall when
    // queries are pipelined on one connection (as Promise.all would do).
    const users = await query(
      `SELECT customer_number, name, COALESCE(is_test, 0) AS is_test,
              to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS joined,
              leaderboard_opt_in AS opt_in,
              to_char(leaderboard_opt_in_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS opted_in_on,
              CASE WHEN last_played_date >= to_char((NOW() AT TIME ZONE 'UTC')::date - 1, 'YYYY-MM-DD')
                   THEN streak ELSE 0 END AS streak
       FROM wurthle_users WHERE password_hash IS NOT NULL`
    );
    const activity = await query(
      `SELECT customer_number, puzzle_date AS date, COUNT(*)::int AS guesses, MIN(created_at) AS first_at
       FROM wurthle_attempts GROUP BY customer_number, puzzle_date`
    );
    const results = await query(
      `SELECT customer_number, puzzle_date AS date, won, attempts, points_earned AS points, created_at
       FROM wurthle_results`
    );
    res.json(buildDailyReport({
      date, now, users, activity, results,
      campaign: { start: CAMPAIGN_START, end: CAMPAIGN_END },
      month: { ...badges.monthBounds(badges.monthOf(date)), label: badges.monthName(badges.monthOf(date)) },
      doublePoints: { today: isDoublePointsDay(date), next: nextDoublePointsDay(date) },
    }));
  } catch (err) {
    console.error("admin/daily error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/admin/leaderboard?month=YYYY-MM ───────────────
// Full standings for a month (past months are final) with real names, for
// staff. Same order as the game: points, then who reached the total first.
// Test accounts are left out.
router.get("/leaderboard", requireAdmin, async (req, res) => {
  try {
    const months = badges.leaderboardMonths(new Date().toISOString().slice(0, 10));
    const picked = months.find((m) => m.key === String(req.query.month || "")) || months.find((m) => m.current) || months[0];
    const { start, end } = badges.monthBounds(picked.key);
    const rows = await query(
      `SELECT u.customer_number, u.name, u.leaderboard_opt_in AS opt_in,
              SUM(r.points_earned)::int AS points, COUNT(*)::int AS games, SUM(r.won)::int AS wins,
              MAX(r.created_at) FILTER (WHERE r.points_earned > 0) AS reached_at
       FROM wurthle_results r JOIN wurthle_users u ON u.customer_number = r.customer_number
       WHERE r.puzzle_date BETWEEN ? AND ? AND COALESCE(u.is_test, 0) = 0
       GROUP BY u.customer_number, u.name, u.leaderboard_opt_in
       HAVING SUM(r.points_earned) > 0
       ORDER BY points DESC, reached_at ASC`,
      [start, end]
    );
    const [tests] = await query(
      `SELECT COUNT(DISTINCT r.customer_number)::int AS n
       FROM wurthle_results r JOIN wurthle_users u ON u.customer_number = r.customer_number
       WHERE r.puzzle_date BETWEEN ? AND ? AND COALESCE(u.is_test, 0) = 1 AND r.points_earned > 0`,
      [start, end]
    );
    res.json({
      months,
      month: { key: picked.key, label: picked.label, final: !picked.current },
      rows: rows.map((r, i) => ({ rank: i + 1, ...r })),
      testAccountsLeftOut: tests ? tests.n : 0,
    });
  } catch (err) {
    console.error("admin/leaderboard error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Badges and rewards ─────────────────────────────────────────────
// GET  /rewards              everything the Rewards tab shows
// POST /rewards/codes        add codes { reward, month?, codes, shared }
// POST /rewards/codes/clear  remove unused codes { reward, month? }
// POST /rewards/gift         set a month's free gift { month, description }
function rewardPool(body) {
  const m = badges.MILESTONE_BY_ID[String(body.reward || "")];
  if (!m) return { error: "Choose which badge the codes are for." };
  if (m.monthly && !badges.isMonth(body.month)) return { error: "Choose the month for the free gift codes." };
  return { milestone: m, month: m.monthly ? body.month : null, pool: m.monthly ? body.month : "" };
}

router.get("/rewards", requireAdmin, async (req, res) => {
  try {
    const date = new Date().toISOString().slice(0, 10);
    const month = badges.monthOf(date);
    await badges.ensurePodiums(date);
    const pools = await query(
      `SELECT reward, pool, shared, COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE assigned_to IS NULL)::int AS unused,
              MAX(code) FILTER (WHERE shared = 1) AS shared_code
       FROM wurthle_reward_codes GROUP BY reward, pool, shared ORDER BY reward, pool`
    );
    const gifts = await query(`SELECT month, description FROM wurthle_gifts ORDER BY month`);
    const unlocks = await query(
      `SELECT b.badge, b.month, b.unlocked_at, b.points_at_unlock, b.code, b.customer_number, u.name, COALESCE(u.is_test, 0) AS is_test
       FROM wurthle_badges b LEFT JOIN wurthle_users u ON u.customer_number = b.customer_number
       ORDER BY b.unlocked_at DESC`
    );
    const podium = await query(
      `SELECT p.month, p.place, p.points, p.customer_number, u.name
       FROM wurthle_podium p LEFT JOIN wurthle_users u ON u.customer_number = p.customer_number
       ORDER BY p.month DESC, p.place`
    );
    const closest = await query(
      `SELECT name, customer_number, balance FROM wurthle_users
       WHERE password_hash IS NOT NULL AND COALESCE(is_test, 0) = 0 AND balance < ?
       ORDER BY balance DESC LIMIT 10`,
      [badges.MILESTONES[badges.MILESTONES.length - 1].points]
    );
    res.json({
      month: { key: month, label: badges.monthLabel(month), next: badges.nextMonth(month), nextLabel: badges.monthLabel(badges.nextMonth(month)) },
      milestones: badges.MILESTONES,
      pools, gifts,
      unlocks: unlocks.map((u) => ({ ...u, monthLabel: badges.monthLabel(u.month) })),
      podium: podium.map((p) => ({ ...p, monthLabel: badges.monthLabel(p.month) })),
      closest: closest.map((c) => {
        const next = badges.MILESTONES.find((m) => m.points > c.balance);
        return { ...c, next: next ? next.name : null, needed: next ? next.points - c.balance : 0 };
      }),
    });
  } catch (err) {
    console.error("admin/rewards error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rewards/codes", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const p = rewardPool(body);
    if (p.error) return res.status(400).json({ error: p.error });
    const codes = [...new Set(String(body.codes || "").split(/[\s,;]+/).map((c) => c.trim()).filter(Boolean))];
    if (!codes.length) return res.status(400).json({ error: "Paste at least one code." });
    if (codes.some((c) => c.length > 64)) return res.status(400).json({ error: "Codes can be up to 64 characters." });
    if (codes.length > 5000) return res.status(400).json({ error: "Add up to 5,000 codes at a time." });
    let added = 0;
    if (body.shared === true) {
      if (codes.length !== 1) return res.status(400).json({ error: "A shared code is one code that everyone gets. Paste just one." });
      // The new shared code replaces any earlier one; players keep codes already given.
      await query(`DELETE FROM wurthle_reward_codes WHERE reward = ? AND pool = ? AND shared = 1`, [p.milestone.id, p.pool]);
      const ins = await query(
        `INSERT INTO wurthle_reward_codes (reward, pool, code, shared) VALUES (?, ?, ?, 1)
         ON CONFLICT (reward, pool, code) DO NOTHING RETURNING id`,
        [p.milestone.id, p.pool, codes[0]]
      );
      added = ins.length;
      if (!added) return res.status(400).json({ error: "That code is already loaded as a single-use code for this badge." });
    } else {
      for (const code of codes) {
        const ins = await query(
          `INSERT INTO wurthle_reward_codes (reward, pool, code, shared) VALUES (?, ?, ?, 0)
           ON CONFLICT (reward, pool, code) DO NOTHING RETURNING id`,
          [p.milestone.id, p.pool, code]
        );
        added += ins.length;
      }
    }
    const handed = await badges.assignWaiting(p.milestone.id, p.month);
    console.log(`[admin] ${added} ${body.shared === true ? "shared" : "single-use"} code(s) added for ${p.milestone.id} ${p.pool}`);
    res.json({ added, skipped: codes.length - added, given: handed.given, stillWaiting: handed.waiting - handed.given });
  } catch (err) {
    console.error("admin/rewards/codes error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rewards/codes/clear", requireAdmin, async (req, res) => {
  try {
    const p = rewardPool(req.body || {});
    if (p.error) return res.status(400).json({ error: p.error });
    const del = await query(
      `DELETE FROM wurthle_reward_codes WHERE reward = ? AND pool = ? AND assigned_to IS NULL RETURNING id`,
      [p.milestone.id, p.pool]
    );
    console.log(`[admin] ${del.length} unused code(s) removed for ${p.milestone.id} ${p.pool}`);
    res.json({ removed: del.length });
  } catch (err) {
    console.error("admin/rewards/clear error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rewards/gift", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    if (!badges.isMonth(body.month)) return res.status(400).json({ error: "Choose a month." });
    const description = String(body.description || "").trim().replace(/\s+/g, " ");
    if (!description) {
      await query(`DELETE FROM wurthle_gifts WHERE month = ?`, [body.month]);
      return res.json({ month: body.month, description: null });
    }
    if (description.length > 120) return res.status(400).json({ error: "Keep the gift description under 120 characters." });
    await query(
      `INSERT INTO wurthle_gifts (month, description) VALUES (?, ?)
       ON CONFLICT (month) DO UPDATE SET description = EXCLUDED.description, updated_at = NOW()`,
      [body.month, description]
    );
    res.json({ month: body.month, description });
  } catch (err) {
    console.error("admin/rewards/gift error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/admin/report ──────────────────────────────────
// Activity data for performance reports. A player "played" on a day if
// they made at least one guess that day. No customer numbers returned.
router.get("/report", requireAdmin, async (req, res) => {
  try {
    const players = await query(
      `SELECT u.name,
              to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS joined,
              u.played, u.wins, u.leaderboard_opt_in AS opt_in,
              CASE WHEN u.last_played_date >= to_char((NOW() AT TIME ZONE 'UTC')::date - 1, 'YYYY-MM-DD')
                   THEN u.streak ELSE 0 END AS streak,
              u.max_streak,
              COALESCE(a.active_days, 0)::int AS active_days, a.first_active, a.last_active,
              COALESCE(r.nov_points, 0)::int AS nov_points
       FROM wurthle_users u
       LEFT JOIN (SELECT customer_number, COUNT(DISTINCT puzzle_date) AS active_days,
                         MIN(puzzle_date) AS first_active, MAX(puzzle_date) AS last_active
                  FROM wurthle_attempts GROUP BY customer_number) a ON a.customer_number = u.customer_number
       LEFT JOIN (SELECT customer_number, SUM(points_earned) AS nov_points FROM wurthle_results
                  WHERE puzzle_date BETWEEN ? AND ? GROUP BY customer_number) r ON r.customer_number = u.customer_number
       WHERE u.password_hash IS NOT NULL
       ORDER BY u.created_at`,
      [CAMPAIGN_START, CAMPAIGN_END]
    );
    const activeByDay = await query(
      `SELECT puzzle_date AS date, COUNT(DISTINCT customer_number)::int AS active
       FROM wurthle_attempts GROUP BY puzzle_date ORDER BY puzzle_date`
    );
    const resultsByDay = await query(
      `SELECT puzzle_date AS date, COUNT(*)::int AS finished, SUM(won)::int AS wins
       FROM wurthle_results GROUP BY puzzle_date ORDER BY puzzle_date`
    );
    const signupsByDay = await query(
      `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, COUNT(*)::int AS signups
       FROM wurthle_users WHERE password_hash IS NOT NULL GROUP BY 1 ORDER BY 1`
    );
    const guessDistribution = await query(
      `SELECT attempts, COUNT(*)::int AS wins FROM wurthle_results WHERE won = 1 GROUP BY attempts ORDER BY attempts`
    );
    res.json({
      generatedAt: new Date().toISOString(),
      campaign: { start: CAMPAIGN_START, end: CAMPAIGN_END },
      players, activeByDay, resultsByDay, signupsByDay, guessDistribution,
    });
  } catch (err) {
    console.error("admin/report error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
