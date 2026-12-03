const express = require("express");
const jwt = require("jsonwebtoken");
const { query } = require("./db");
const { SECRET } = require("./tokens");
const { hashPassword, verifyPassword } = require("./passwords");
const { VALID_GUESSES, puzzleNoFor, answerForDate, scoreGuess } = require("./wurthle-words");
const badges = require("./wurthle-badges");

const router = express.Router();

const MAX_ATTEMPTS = 5;

// ─── Leaderboard: calendar month, starts fresh on the 1st ────────────
// (November 2026 was the PLAY. SPEND. WIN. campaign.)
const LEADERBOARD_SIZE = 50;
function leaderboardWindow(dateStr) {
  const month = badges.monthOf(dateStr);
  return { month, label: badges.monthName(month), ...badges.monthBounds(month) };
}

// ─── Accounts ───────────────────────────────────────────────────────
// Würth UK customer numbers start with 308.
const CUSTOMER_NUMBER_RE = /^308\d{4,9}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_FAILED_LOGINS = 10;
const LOCKOUT_MINUTES = 15;
const SESSION_VERSION = 2; // bump to invalidate every existing session
const BAD_LOGIN = "Customer number or password is incorrect.";

// ─── Helpers ─────────────────────────────────────────────────────────
function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function dayBefore(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// The stored streak only changes when a game finishes, so a player who
// skipped days still has their old number until they next play.
function currentStreak(user, dateStr) {
  const last = user.last_played_date;
  return last === dateStr || last === dayBefore(dateStr) ? user.streak : 0;
}

function pointsForStreak(streak) {
  if (streak >= 21) return 6;
  if (streak >= 14) return 5;
  if (streak >= 7) return 4;
  return 3;
}

// ─── Double points days (UK dates, YYYY-MM-DD) ───────────────────────
// A win on one of these days scores twice the usual points, streak bonus
// included. More days can be added here or in the DOUBLE_POINT_DAYS env
// var (comma-separated) without touching the rest of the code.
const DOUBLE_POINT_DAYS = new Set([
  "2026-11-18",
  "2026-11-25",
  ...String(process.env.DOUBLE_POINT_DAYS || "").split(",").map((d) => d.trim()).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
]);

function isDoublePointsDay(dateStr) {
  return DOUBLE_POINT_DAYS.has(dateStr);
}

function pointsFor(streak, dateStr) {
  return pointsForStreak(streak) * (isDoublePointsDay(dateStr) ? 2 : 1);
}

function nextDoublePointsDay(dateStr) {
  return [...DOUBLE_POINT_DAYS].filter((d) => d > dateStr).sort()[0] || null;
}

async function getOrCreatePuzzle(dateStr) {
  const existing = await query(
    `SELECT date, puzzle_no, answer FROM wurthle_puzzles WHERE date = ?`,
    [dateStr]
  );
  if (existing.length) return existing[0];

  const puzzleNo = puzzleNoFor(dateStr);
  const answer = answerForDate(dateStr);
  await query(
    `INSERT INTO wurthle_puzzles (date, puzzle_no, answer) VALUES (?, ?, ?)
     ON CONFLICT (date) DO NOTHING`,
    [dateStr, puzzleNo, answer]
  );
  return { date: dateStr, puzzle_no: puzzleNo, answer };
}

async function getUser(customerNumber) {
  const [row] = await query(`SELECT * FROM wurthle_users WHERE customer_number = ?`, [customerNumber]);
  return row || null;
}

async function addActivity(customerNumber, label, amount) {
  await query(
    `INSERT INTO wurthle_activity (customer_number, label, amount) VALUES (?, ?, ?)`,
    [customerNumber, label, amount]
  );
}

// Accepts "308 123 4567", "308-123-4567" or a JSON number.
function normaliseCustomerNumber(raw) {
  if (typeof raw === "number") raw = String(raw);
  if (typeof raw !== "string") return "";
  return raw.replace(/[\s.\-]/g, "");
}

// Request fields must be real strings — String() would turn an object
// into "[object Object]" or an array into "a,b".
function textField(v) {
  return typeof v === "string" ? v : null;
}

function issueSession(user) {
  const token = jwt.sign(
    { sub: user.customer_number, name: user.name, wurthle: SESSION_VERSION },
    SECRET,
    { expiresIn: "30d" }
  );
  return {
    token,
    user: { customerNumber: user.customer_number, name: user.name },
    mustChangePassword: !!user.must_change_password,
  };
}

// ─── Auth middleware ────────────────────────────────────────────────
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Sign in required" });
  try {
    const decoded = jwt.verify(token, SECRET);
    if (decoded.wurthle !== SESSION_VERSION || !decoded.sub) {
      return res.status(401).json({ error: "Please sign in again" });
    }
    req.user = { customerNumber: decoded.sub };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Session expired" });
  }
}

// ─── POST /api/wurthle/register ─────────────────────────────────────
// Customer numbers aren't verified against Würth's systems yet, so the
// first person to register a number owns it. Clearing password_hash in
// the database lets the real customer re-register and keep the progress.
router.post("/register", async (req, res) => {
  try {
    const customerNumber = normaliseCustomerNumber(req.body.customerNumber);
    const name = (textField(req.body.name) || "").trim().replace(/\s+/g, " ");
    const password = textField(req.body.password);

    if (!CUSTOMER_NUMBER_RE.test(customerNumber)) {
      return res.status(400).json({ error: "Enter your Würth customer number — it starts with 308." });
    }
    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: "Enter your name (2–60 characters)." });
    }
    if (password === null || password.length < MIN_PASSWORD_LENGTH || password.length > 200) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }

    const existing = await getUser(customerNumber);
    if (existing && existing.password_hash) {
      return res.status(409).json({ error: "An account already exists for this customer number. Sign in instead." });
    }

    const passwordHash = await hashPassword(password);
    if (existing) {
      await query(
        `UPDATE wurthle_users SET name = ?, password_hash = ?, failed_logins = 0, locked_until = NULL,
           must_change_password = 0, last_login_at = NOW()
         WHERE customer_number = ?`,
        [name, passwordHash, customerNumber]
      );
    } else {
      await query(
        `INSERT INTO wurthle_users (customer_number, name, password_hash, last_login_at) VALUES (?, ?, ?, NOW())`,
        [customerNumber, name, passwordHash]
      );
    }

    res.json(issueSession({ customer_number: customerNumber, name }));
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "An account already exists for this customer number. Sign in instead." });
    }
    console.error("wurthle/register error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/login ────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const customerNumber = normaliseCustomerNumber(req.body.customerNumber);
    const password = textField(req.body.password);
    if (!customerNumber || !password) {
      return res.status(400).json({ error: "Enter your customer number and password." });
    }

    const user = await getUser(customerNumber);
    if (!user || !user.password_hash) {
      return res.status(401).json({ error: BAD_LOGIN });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const mins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return res.status(429).json({ error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` });
    }

    if (!(await verifyPassword(password, user.password_hash))) {
      const failed = (user.failed_logins || 0) + 1;
      if (failed >= MAX_FAILED_LOGINS) {
        await query(
          `UPDATE wurthle_users SET failed_logins = 0,
             locked_until = NOW() + (? || ' minutes')::interval
           WHERE customer_number = ?`,
          [String(LOCKOUT_MINUTES), customerNumber]
        );
      } else {
        await query(`UPDATE wurthle_users SET failed_logins = ? WHERE customer_number = ?`, [failed, customerNumber]);
      }
      return res.status(401).json({ error: BAD_LOGIN });
    }

    await query(
      `UPDATE wurthle_users SET failed_logins = 0, locked_until = NULL, last_login_at = NOW()
       WHERE customer_number = ?`,
      [customerNumber]
    );

    res.json(issueSession(user));
  } catch (err) {
    console.error("wurthle/login error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/state ─────────────────────────────────────────
router.get("/state", requireAuth, async (req, res) => {
  try {
    const { customerNumber } = req.user;
    const dateStr = todayKey();

    const user = await getUser(customerNumber);
    if (!user) return res.status(401).json({ error: "Please sign in again" });
    const puzzle = await getOrCreatePuzzle(dateStr);

    const attemptRows = await query(
      `SELECT attempt_no, guess, result FROM wurthle_attempts
       WHERE customer_number = ? AND puzzle_date = ?
       ORDER BY attempt_no ASC`,
      [customerNumber, dateStr]
    );
    const attempts = attemptRows.map((r) => ({ guess: r.guess, result: JSON.parse(r.result) }));

    const resultRows = await query(
      `SELECT won, attempts, points_earned FROM wurthle_results
       WHERE customer_number = ? AND puzzle_date = ?`,
      [customerNumber, dateStr]
    );
    const todaysResult = resultRows[0] || null;

    const gameOver = !!todaysResult;
    const won = todaysResult ? !!todaysResult.won : false;
    const streak = currentStreak(user, dateStr);

    const activity = await query(
      `SELECT label, amount, created_at FROM wurthle_activity
       WHERE customer_number = ? ORDER BY id DESC LIMIT 10`,
      [customerNumber]
    );

    const lb = leaderboardWindow(dateStr);
    const [campaignRow] = await query(
      `SELECT COALESCE(SUM(points_earned), 0)::int AS pts
       FROM wurthle_results
       WHERE customer_number = ? AND puzzle_date BETWEEN ? AND ?`,
      [customerNumber, lb.start, lb.end]
    );
    const campaignPoints = campaignRow ? campaignRow.pts : 0;

    // Badges never stop the game loading.
    let badgeInfo = null;
    try {
      await badges.ensurePodiums(dateStr);
      await badges.syncBadges(customerNumber, user.balance, dateStr);
      badgeInfo = await badges.badgeState(customerNumber, user.balance, dateStr);
    } catch (err) {
      console.error("wurthle/state badges error:", err);
    }

    res.json({
      user: { customerNumber: user.customer_number, name: user.name },
      today: {
        puzzleNo: puzzle.puzzle_no,
        date: dateStr,
        attempts,
        won,
        gameOver,
        answer: gameOver ? puzzle.answer : null,
        maxAttempts: MAX_ATTEMPTS,
      },
      stats: {
        played: user.played,
        wins: user.wins,
        streak,
        maxStreak: user.max_streak,
        distribution: JSON.parse(user.distribution),
      },
      balance: user.balance,
      pointsForToday: pointsFor(streak + (won ? 0 : 1), dateStr),
      doublePoints: { today: isDoublePointsDay(dateStr), next: nextDoublePointsDay(dateStr) },
      activity,
      leaderboardOptIn: !!user.leaderboard_opt_in,
      mustChangePassword: !!user.must_change_password,
      campaign: {
        start: lb.start,
        end: lb.end,
        month: lb.month,
        label: lb.label,
        points: campaignPoints,
      },
      badges: badgeInfo,
    });
  } catch (err) {
    console.error("wurthle/state error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/opt-in ───────────────────────────────────────
router.post("/opt-in", requireAuth, async (req, res) => {
  try {
    const { customerNumber } = req.user;
    const optIn = req.body.optIn ? 1 : 0;
    // Opting in is acceptance of the campaign T&Cs, so keep when it happened.
    await query(
      `UPDATE wurthle_users SET leaderboard_opt_in = ?,
         leaderboard_opt_in_at = CASE WHEN ? = 1 THEN NOW() ELSE leaderboard_opt_in_at END
       WHERE customer_number = ?`,
      [optIn, optIn, customerNumber]
    );
    res.json({ success: true, leaderboardOptIn: !!optIn });
  } catch (err) {
    console.error("wurthle/opt-in error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/change-password ──────────────────────────────
// After an admin reset (must_change_password = 1) the session itself
// proves the customer just signed in with the temporary password.
router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { customerNumber } = req.user;
    const currentPassword = textField(req.body.currentPassword) || "";
    const newPassword = textField(req.body.newPassword) || "";

    const user = await getUser(customerNumber);
    if (!user) return res.status(401).json({ error: "Please sign in again" });

    if (!user.must_change_password && !(await verifyPassword(currentPassword, user.password_hash))) {
      return res.status(400).json({ error: "Your current password is incorrect." });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 200) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }
    if (await verifyPassword(newPassword, user.password_hash)) {
      return res.status(400).json({ error: "Choose a password you haven't used here before." });
    }

    await query(
      `UPDATE wurthle_users SET password_hash = ?, must_change_password = 0 WHERE customer_number = ?`,
      [await hashPassword(newPassword), customerNumber]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("wurthle/change-password error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── GET /api/wurthle/leaderboard ───────────────────────────────────
// Never falls back to the customer number — that must stay private.
function anonymiseName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Würthle player";
  // Array.from splits by character, so an emoji or accented initial stays whole.
  const first = Array.from(parts[0]).slice(0, 24).join("");
  if (parts.length < 2) return first;
  return first + " " + Array.from(parts[parts.length - 1])[0].toUpperCase() + ".";
}

router.get("/leaderboard", requireAuth, async (req, res) => {
  try {
    const { customerNumber: me } = req.user;
    // ?month=YYYY-MM shows a past month's final standings; default is this month.
    const months = badges.leaderboardMonths(todayKey());
    const picked = months.find((m) => m.key === String(req.query.month || "")) || months.find((m) => m.current) || months[0];
    const lb = { month: picked.key, label: picked.name, fullLabel: picked.label, final: !picked.current, ...badges.monthBounds(picked.key) };

    // Test accounts are hidden from everyone but themselves, matching the
    // podium badges, which leave them out.
    const fullRanked = await query(
      `SELECT
          u.customer_number AS customer_number,
          u.name AS name,
          u.leaderboard_opt_in AS opt_in,
          SUM(r.points_earned)::int AS points,
          MAX(r.created_at) FILTER (WHERE r.points_earned > 0) AS reached_at
       FROM wurthle_results r
       JOIN wurthle_users u ON u.customer_number = r.customer_number
       WHERE r.puzzle_date BETWEEN ? AND ?
         AND (COALESCE(u.is_test, 0) = 0 OR u.customer_number = ?)
       GROUP BY u.customer_number, u.name, u.leaderboard_opt_in
       HAVING SUM(r.points_earned) > 0
       ORDER BY points DESC, reached_at ASC`,
      [lb.start, lb.end, me]
    );

    // Badges and podium medals show next to names (anonymous rows too: a
    // badge says nothing about who the player is).
    const badgesBy = {}, podiumBy = {};
    try {
      const order = Object.fromEntries(badges.MILESTONES.map((m, i) => [m.id, i]));
      for (const b of await query(`SELECT customer_number, badge FROM wurthle_badges`)) {
        if (order[b.badge] === undefined) continue;
        (badgesBy[b.customer_number] = badgesBy[b.customer_number] || []).push(b.badge);
      }
      for (const list of Object.values(badgesBy)) list.sort((a, b) => order[a] - order[b]);
      for (const p of await query(`SELECT customer_number, month, place FROM wurthle_podium ORDER BY month`)) {
        (podiumBy[p.customer_number] = podiumBy[p.customer_number] || []).push({ place: p.place, label: badges.monthLabel(p.month) });
      }
    } catch (err) {
      console.error("wurthle/leaderboard badges error:", err);
    }

    const ranked = fullRanked.map((r, i) => ({
      rank: i + 1,
      displayName: r.opt_in ? anonymiseName(r.name) : "Anonymous player",
      points: r.points,
      isMe: r.customer_number === me,
      optedIn: !!r.opt_in,
      badges: badgesBy[r.customer_number] || [],
      podium: podiumBy[r.customer_number] || [],
    }));

    const top = ranked.slice(0, LEADERBOARD_SIZE);
    const meRow = ranked.find((r) => r.isMe) || null;

    res.json({
      campaign: { start: lb.start, end: lb.end, month: lb.month, label: lb.label, fullLabel: lb.fullLabel, final: lb.final, size: LEADERBOARD_SIZE },
      months: months.map((m) => ({ key: m.key, name: m.name, current: m.current })),
      top,
      me: meRow && meRow.rank > LEADERBOARD_SIZE ? meRow : null,
      myPoints: meRow ? meRow.points : 0,
      myRank: meRow ? meRow.rank : null,
      totalPlayers: ranked.length,
    });
  } catch (err) {
    console.error("wurthle/leaderboard error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/guess ────────────────────────────────────────
router.post("/guess", requireAuth, async (req, res) => {
  try {
    const { customerNumber } = req.user;
    const dateStr = todayKey();
    const guess = (textField(req.body.guess) || "").toUpperCase();

    if (!/^[A-Z]{5}$/.test(guess)) {
      return res.status(400).json({ error: "Guess must be 5 letters" });
    }
    if (!VALID_GUESSES.has(guess)) {
      return res.status(400).json({ error: "Not in word list" });
    }

    const user = await getUser(customerNumber);
    if (!user) return res.status(401).json({ error: "Please sign in again" });
    const puzzle = await getOrCreatePuzzle(dateStr);

    const existingResult = await query(
      `SELECT won FROM wurthle_results WHERE customer_number = ? AND puzzle_date = ?`,
      [customerNumber,dateStr]
    );
    if (existingResult.length) {
      return res.status(400).json({ error: "Today's puzzle already finished" });
    }

    const [attemptCount] = await query(
      `SELECT COUNT(*)::int AS n FROM wurthle_attempts
       WHERE customer_number = ? AND puzzle_date = ?`,
      [customerNumber,dateStr]
    );
    const attempts = attemptCount ? attemptCount.n : 0;

    if (attempts >= MAX_ATTEMPTS) {
      return res.status(400).json({ error: "No attempts left" });
    }

    const result = scoreGuess(guess, puzzle.answer);
    const attemptNo = attempts + 1;
    // A unique index on (customer_number, puzzle_date, attempt_no) means
    // guesses fired in parallel can't each claim the same attempt slot.
    const claimed = await query(
      `INSERT INTO wurthle_attempts (customer_number, puzzle_date, attempt_no, guess, result)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (customer_number, puzzle_date, attempt_no) DO NOTHING
       RETURNING id`,
      [customerNumber, dateStr, attemptNo, guess, JSON.stringify(result)]
    );
    if (!claimed.length) {
      return res.status(409).json({ error: "One guess at a time — please try again." });
    }

    const won = guess === puzzle.answer;
    const finished = won || attemptNo === MAX_ATTEMPTS;
    let pointsEarned = 0;
    let newBadges = [];
    let newStreak = user.streak;
    let newBalance = user.balance;
    let newMaxStreak = user.max_streak;
    let newPlayed = user.played;
    let newWins = user.wins;
    let distribution = JSON.parse(user.distribution);
    while (distribution.length < MAX_ATTEMPTS) distribution.push(0);
    if (distribution.length > MAX_ATTEMPTS) distribution = distribution.slice(0, MAX_ATTEMPTS);

    if (finished) {
      newPlayed += 1;
      if (won) {
        newWins += 1;
        distribution[attemptNo - 1] += 1;
        newStreak = user.last_played_date === dayBefore(dateStr) || user.last_played_date == null
          ? user.streak + 1
          : 1;
        newMaxStreak = Math.max(newMaxStreak, newStreak);
        pointsEarned = pointsFor(newStreak, dateStr);
        newBalance += pointsEarned;
      } else {
        newStreak = 0;
      }

      // The results row is the single record of a finished game; whoever
      // inserts it first is the one that counts.
      const recorded = await query(
        `INSERT INTO wurthle_results (customer_number, puzzle_date, won, attempts, points_earned)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (customer_number, puzzle_date) DO NOTHING
         RETURNING customer_number`,
        [customerNumber, dateStr, won ? 1 : 0, attemptNo, pointsEarned]
      );
      if (!recorded.length) {
        return res.status(409).json({ error: "Today's puzzle already finished" });
      }

      await query(
        `UPDATE wurthle_users SET
           streak = ?, max_streak = ?, played = ?, wins = ?,
           distribution = ?, balance = ?, last_played_date = ?
         WHERE customer_number = ?`,
        [newStreak, newMaxStreak, newPlayed, newWins,
         JSON.stringify(distribution), newBalance, dateStr, customerNumber]
      );
      if (won) {
        await addActivity(customerNumber,
          `Würthle #${puzzle.puzzle_no} solved (${attemptNo}/${MAX_ATTEMPTS})${isDoublePointsDay(dateStr) ? " · double points" : ""}`,
          pointsEarned);
        try {
          newBadges = await badges.syncBadges(customerNumber, newBalance, dateStr);
        } catch (err) {
          console.error("wurthle/guess badges error:", err);
        }
      }
    }

    res.json({
      result,
      attemptNo,
      gameOver: finished,
      won,
      answer: finished ? puzzle.answer : null,
      pointsEarned,
      doublePoints: isDoublePointsDay(dateStr),
      balance: newBalance,
      streak: newStreak,
      maxStreak: newMaxStreak,
      newBadges,
    });
  } catch (err) {
    console.error("wurthle/guess error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── POST /api/wurthle/badges/seen ──────────────────────────────────
// The unlock celebration has been shown: don't show it again.
router.post("/badges/seen", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const list = (v) => (Array.isArray(v) ? v.slice(0, 20).map(String) : []);
    res.json(await badges.markSeen(req.user.customerNumber, { badges: list(body.badges), podium: list(body.podium) }));
  } catch (err) {
    console.error("wurthle/badges/seen error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
module.exports.isDoublePointsDay = isDoublePointsDay;
module.exports.nextDoublePointsDay = nextDoublePointsDay;
