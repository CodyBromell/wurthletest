// Würthle badges.
//
// Milestone badges unlock once, as soon as a player's total points (all
// months added together) reach the target, and each comes with a reward
// code for the Würth eShop. Codes are added by staff on the admin page:
// either one shared code that everyone gets, or a list of single-use
// codes handed out one per player. A player who unlocks a badge before
// any codes are loaded sees "your code is on its way" and gets one as soon
// as codes are added.
//
// The ORSY Unlock's reward is that month's free gift, so its codes (and the
// gift description) are kept per month: a player gets the gift for the
// month they unlocked it in.
//
// Podium badges go to the top three of each finished month (from November
// 2026), ranked like the leaderboard: points that month, then whoever
// reached the total first. Test accounts are left out.

const { query } = require("./db");

const MILESTONES = [
  { id: "bitbox", name: "The Bit Box", points: 100, reward: "5% off your next eShop order", image: "/badges/bit-box.webp" },
  { id: "ratchet", name: "The Ratchet", points: 150, reward: "10% off your next eShop order", image: "/badges/ratchet.webp" },
  { id: "orsy", name: "The ORSY Unlock", points: 200, reward: "This month’s free gift", image: "/badges/orsy-unlock.webp", monthly: true },
];
const MILESTONE_BY_ID = Object.fromEntries(MILESTONES.map((m) => [m.id, m]));
const FIRST_PODIUM_MONTH = "2026-11";
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// ─── Months (from YYYY-MM-DD day keys) ───────────────────────────────
const monthOf = (dateStr) => dateStr.slice(0, 7);
function nextMonth(m) {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
}
function monthBounds(m) {
  const [y, mo] = m.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { start: `${m}-01`, end: `${m}-${String(last).padStart(2, "0")}` };
}
function monthName(m) {
  return MONTH_NAMES[Number(m.slice(5, 7)) - 1];
}
const monthLabel = (m) => `${monthName(m)} ${m.slice(0, 4)}`;
const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ""));

// Leaderboard months that can be looked at: November 2026 (the first) to the
// current month, newest first. Past months are final.
function leaderboardMonths(dateStr) {
  const current = monthOf(dateStr);
  const list = [];
  for (let m = FIRST_PODIUM_MONTH; m <= current; m = nextMonth(m)) {
    list.unshift({ key: m, name: monthName(m), label: monthLabel(m), current: m === current });
  }
  return list.length ? list : [{ key: current, name: monthName(current), label: monthLabel(current), current: true }];
}

// ─── Reward codes ────────────────────────────────────────────────────
const poolFor = (badgeId, month) => (MILESTONE_BY_ID[badgeId] && MILESTONE_BY_ID[badgeId].monthly ? month : "");

// Gives the player a code for a badge they have unlocked but have no code
// for yet: the next unused single-use code, otherwise the shared code.
async function assignCode(customerNumber, badgeId, month) {
  const pool = poolFor(badgeId, month);
  const claimed = await query(
    `UPDATE wurthle_reward_codes SET assigned_to = ?, assigned_at = NOW()
     WHERE id = (SELECT id FROM wurthle_reward_codes
                 WHERE reward = ? AND pool = ? AND shared = 0 AND assigned_to IS NULL
                 ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
     RETURNING id, code`,
    [customerNumber, badgeId, pool]
  );
  let code = claimed.length ? claimed[0].code : null;
  if (!code) {
    const shared = await query(
      `SELECT code FROM wurthle_reward_codes WHERE reward = ? AND pool = ? AND shared = 1 ORDER BY id DESC LIMIT 1`,
      [badgeId, pool]
    );
    code = shared.length ? shared[0].code : null;
  }
  if (!code) return null;
  const set = await query(
    `UPDATE wurthle_badges SET code = ?, code_at = NOW()
     WHERE customer_number = ? AND badge = ? AND code IS NULL RETURNING code`,
    [code, customerNumber, badgeId]
  );
  // Another request got there first: put the single-use code back.
  if (!set.length && claimed.length) {
    await query(`UPDATE wurthle_reward_codes SET assigned_to = NULL, assigned_at = NULL WHERE id = ?`, [claimed[0].id]);
  }
  return set.length ? code : null;
}

// After staff add codes: hand them to everyone who is waiting for one.
async function assignWaiting(badgeId, month) {
  const waiting = await query(
    `SELECT customer_number, month FROM wurthle_badges
     WHERE badge = ? AND code IS NULL ${MILESTONE_BY_ID[badgeId].monthly ? "AND month = ?" : ""}
     ORDER BY unlocked_at`,
    MILESTONE_BY_ID[badgeId].monthly ? [badgeId, month] : [badgeId]
  );
  let given = 0;
  for (const w of waiting) {
    if (await assignCode(w.customer_number, badgeId, w.month)) given++;
    else break; // out of codes
  }
  return { waiting: waiting.length, given };
}

// ─── Unlocking ───────────────────────────────────────────────────────
// Unlocks any milestone the total has reached and tries to fill in codes.
// Safe to call repeatedly; returns the ids unlocked by this call.
async function syncBadges(customerNumber, total, dateStr) {
  const month = monthOf(dateStr);
  let rows = await query(`SELECT badge, month, code FROM wurthle_badges WHERE customer_number = ?`, [customerNumber]);
  const have = new Set(rows.map((r) => r.badge));
  const unlocked = [];
  for (const m of MILESTONES) {
    if (total < m.points || have.has(m.id)) continue;
    const ins = await query(
      `INSERT INTO wurthle_badges (customer_number, badge, month, points_at_unlock)
       VALUES (?, ?, ?, ?) ON CONFLICT (customer_number, badge) DO NOTHING RETURNING badge`,
      [customerNumber, m.id, month, total]
    );
    if (ins.length) unlocked.push(m.id);
  }
  if (unlocked.length) rows = await query(`SELECT badge, month, code FROM wurthle_badges WHERE customer_number = ?`, [customerNumber]);
  for (const r of rows) {
    if (!r.code && MILESTONE_BY_ID[r.badge]) await assignCode(customerNumber, r.badge, r.month);
  }
  return unlocked;
}

// ─── Podium ──────────────────────────────────────────────────────────
let podiumsDoneBefore = null; // per server instance: months before this are settled

async function ensurePodiums(dateStr) {
  const current = monthOf(dateStr);
  if (podiumsDoneBefore === current) return;
  const done = new Set((await query(`SELECT DISTINCT month FROM wurthle_podium`)).map((r) => r.month));
  for (let m = FIRST_PODIUM_MONTH; m < current; m = nextMonth(m)) {
    if (done.has(m)) continue;
    const { start, end } = monthBounds(m);
    const top = await query(
      `SELECT r.customer_number, SUM(r.points_earned)::int AS points,
              MAX(r.created_at) FILTER (WHERE r.points_earned > 0) AS reached_at
       FROM wurthle_results r JOIN wurthle_users u ON u.customer_number = r.customer_number
       WHERE r.puzzle_date BETWEEN ? AND ? AND COALESCE(u.is_test, 0) = 0
       GROUP BY r.customer_number
       HAVING SUM(r.points_earned) > 0
       ORDER BY points DESC, reached_at ASC
       LIMIT 3`,
      [start, end]
    );
    for (let i = 0; i < top.length; i++) {
      await query(
        `INSERT INTO wurthle_podium (month, place, customer_number, points) VALUES (?, ?, ?, ?)
         ON CONFLICT (month, place) DO NOTHING`,
        [m, i + 1, top[i].customer_number, top[i].points]
      );
    }
  }
  podiumsDoneBefore = current;
}

// ─── What the player sees ────────────────────────────────────────────
async function giftsFor(months) {
  if (!months.length) return {};
  const rows = await query(`SELECT month, description FROM wurthle_gifts`);
  return Object.fromEntries(rows.filter((r) => months.includes(r.month)).map((r) => [r.month, r.description]));
}

async function badgeState(customerNumber, total, dateStr) {
  const month = monthOf(dateStr);
  const rows = await query(
    `SELECT badge, month, unlocked_at, code, seen_at FROM wurthle_badges WHERE customer_number = ?`,
    [customerNumber]
  );
  const byId = Object.fromEntries(rows.map((r) => [r.badge, r]));
  const gifts = await giftsFor([...new Set([month, ...rows.map((r) => r.month)])]);
  const milestones = MILESTONES.map((m) => {
    const r = byId[m.id];
    const giftMonth = r ? r.month : month;
    const gift = m.monthly ? gifts[giftMonth] || null : null;
    return {
      id: m.id, name: m.name, points: m.points, image: m.image,
      reward: m.monthly ? (gift ? `Free gift: ${gift}` : `${monthName(giftMonth)}’s free gift`) : m.reward,
      unlocked: !!r,
      unlockedAt: r ? r.unlocked_at : null,
      code: r ? r.code : null,
      isNew: !!r && !r.seen_at,
    };
  });
  const nextM = MILESTONES.find((m) => !byId[m.id]);
  const prevPoints = nextM ? Math.max(0, ...MILESTONES.filter((m) => m.points < nextM.points).map((m) => m.points)) : 0;
  const podium = await query(
    `SELECT month, place, points, seen_at FROM wurthle_podium WHERE customer_number = ? ORDER BY month DESC`,
    [customerNumber]
  );
  return {
    total,
    milestones,
    next: nextM ? { id: nextM.id, name: nextM.name, points: nextM.points, from: prevPoints, needed: Math.max(0, nextM.points - total) } : null,
    podium: podium.map((p) => ({ month: p.month, label: monthLabel(p.month), place: p.place, points: p.points, isNew: !p.seen_at })),
    month: { key: month, label: monthName(month) },
  };
}

async function markSeen(customerNumber, { badges = [], podium = [] } = {}) {
  const ids = badges.filter((b) => MILESTONE_BY_ID[b]);
  for (const b of ids) {
    await query(`UPDATE wurthle_badges SET seen_at = NOW() WHERE customer_number = ? AND badge = ? AND seen_at IS NULL`, [customerNumber, b]);
  }
  const months = podium.filter(isMonth);
  for (const m of months) {
    await query(`UPDATE wurthle_podium SET seen_at = NOW() WHERE customer_number = ? AND month = ? AND seen_at IS NULL`, [customerNumber, m]);
  }
  return { badges: ids.length, podium: months.length };
}

module.exports = {
  MILESTONES, MILESTONE_BY_ID, FIRST_PODIUM_MONTH,
  monthOf, monthBounds, monthName, monthLabel, nextMonth, isMonth, poolFor, leaderboardMonths,
  assignCode, assignWaiting, syncBadges, ensurePodiums, badgeState, markSeen,
};
