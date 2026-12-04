// Würthle game page — served at /wurthle
// All state lives on the server; this client just renders.

const { WURTH_LOGO_SRC } = require("./wurth-logo");
const { FONT_PRELOADS, BASE_CSS } = require("./wurthle-theme");
const { MILESTONES } = require("./wurthle-badges");

function getWurthleHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Würthle — Daily word game</title>
${FONT_PRELOADS}
<style>
${BASE_CSS}

  .wurthle-wrap {
    max-width: 560px;
    margin: 0 auto;
    padding: 20px 18px 60px;
    min-height: 100vh;
  }

  /* ─── Header card ────────────────────────────────────────── */
  .account-bar {
    display: flex; justify-content: space-between; align-items: center;
    padding: 14px 16px;
    background: var(--surface);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    margin-bottom: 18px;
  }
  .account-left { display: flex; align-items: center; gap: 12px; }
  .avatar {
    width: 40px; height: 40px; border-radius: 50%;
    background: linear-gradient(135deg, #CC0000, #A30000);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    font-weight: 600; font-size: 14px;
    letter-spacing: 0.02em;
    box-shadow: 0 2px 6px rgba(204, 0, 0, 0.25);
  }
  .account-name { font-size: 14px; font-weight: 500; line-height: 1.2; }
  .account-sub { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
  .logout-link {
    background: none; border: none; color: var(--muted); cursor: pointer;
    font-size: 11px; padding: 2px 0; margin-top: 2px;
    text-decoration: none; border-bottom: 1px dotted var(--muted);
  }
  .logout-link:hover { color: var(--ink); border-bottom-color: var(--ink); }

  .balance-pill {
    display: flex; align-items: baseline; gap: 6px;
    padding: 8px 14px;
    background: var(--bg-chip);
    border-radius: 100px;
  }
  .balance-label { font-size: 10px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; font-weight: 500; }
  .balance-val { font-size: 17px; font-weight: 600; color: var(--wurth-red); letter-spacing: -0.01em; }

  /* ─── Tabs ────────────────────────────────────────────────── */
  .tabs {
    display: flex;
    background: var(--surface);
    border-radius: 100px;
    padding: 4px;
    margin-bottom: 18px;
    box-shadow: var(--shadow-sm);
  }
  .tab-btn {
    flex: 1; padding: 10px 6px;
    background: transparent; border: none;
    font-size: 12.5px; font-weight: 500; color: var(--muted);
    cursor: pointer; border-radius: 100px;
    transition: all 0.2s var(--ease);
    letter-spacing: 0;
    white-space: nowrap;
  }
  .tab-btn.active {
    color: #fff;
    background: var(--ink);
    box-shadow: 0 1px 2px rgba(0,0,0,0.1);
  }
  .tab-btn:not(.active):hover { color: var(--ink); }
  .tab-panel { display: none; }
  .tab-panel.active { display: block; animation: fadeIn 0.3s var(--ease); }
  @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

  /* ─── Toast ──────────────────────────────────────────────── */
  .wurthle-toast {
    position: fixed; left: 50%; top: 24px; transform: translateX(-50%) translateY(-8px);
    background: var(--ink);
    color: #fff;
    padding: 12px 20px;
    border-radius: 100px;
    font-size: 13px; font-weight: 500;
    opacity: 0; pointer-events: none;
    transition: opacity 0.2s var(--ease), transform 0.3s var(--ease);
    z-index: 100;
    box-shadow: var(--shadow-lg);
    letter-spacing: 0;
  }
  .wurthle-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

  /* ─── Game header ────────────────────────────────────────── */
  .game-header {
    display: flex; justify-content: space-between; align-items: flex-start;
    padding: 0 4px 16px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 16px;
  }
  .icon-btn {
    width: 36px; height: 36px; border-radius: 50%;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer; font-size: 14px;
    display: flex; align-items: center; justify-content: center;
    font-weight: 500;
    transition: all 0.15s var(--ease);
  }
  .icon-btn:hover {
    background: var(--ink);
    color: #fff;
    border-color: var(--ink);
  }
  .brand-block { text-align: center; flex: 1; }
  .brand-title {
    font-size: 28px; font-weight: 700;
    line-height: 1; letter-spacing: -0.02em;
    font-feature-settings: 'ss01';
  }
  .brand-sub {
    font-size: 11.5px; color: var(--muted);
    margin-top: 6px; letter-spacing: 0.01em;
  }

  /* ─── Stat chips ─────────────────────────────────────────── */
  .stat-row {
    display: flex; justify-content: space-between; align-items: center;
    padding: 0 4px 16px;
  }
  .stat-chips { display: flex; gap: 10px; }
  .stat-chip {
    padding: 7px 12px;
    border-radius: var(--radius-sm);
    text-align: center;
    min-width: 56px;
  }
  .stat-chip.light { background: var(--bg-chip); color: var(--ink); }
  .stat-chip.dark { background: var(--ink); color: #fff; }
  .stat-chip-label {
    font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; font-weight: 500;
    opacity: 0.7;
  }
  .stat-chip-val {
    font-size: 16px; font-weight: 600; margin-top: 1px;
    letter-spacing: -0.01em;
  }
  .puzzle-no { font-size: 11px; color: var(--muted-2); letter-spacing: 0.02em; }
  .stat-chip.double { background: var(--wurth-red); color: #fff; }

  /* ─── Double points banner ───────────────────────────────── */
  .promo-banner {
    display: none; align-items: center; gap: 12px;
    margin: -4px 0 16px; padding: 11px 14px;
    border-radius: var(--radius);
    font-size: 12.5px; line-height: 1.35;
  }
  .promo-banner.show { display: flex; }
  .promo-banner.live { background: var(--wurth-red); color: #fff; box-shadow: var(--shadow-sm); }
  .promo-banner.soon { background: #FFF7F0; border: 1px solid #FFDDC2; color: var(--ink); }
  .promo-badge {
    flex-shrink: 0; width: 38px; height: 38px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 17px; font-weight: 700; letter-spacing: -0.02em;
  }
  .promo-banner.live .promo-badge { background: #fff; color: var(--wurth-red); }
  .promo-banner.soon .promo-badge { background: var(--wurth-red); color: #fff; }
  .promo-title { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.02em; }

  /* ─── Board ──────────────────────────────────────────────── */
  .wurthle-board {
    display: grid; grid-template-rows: repeat(5, 1fr); gap: 6px;
    margin: 0 auto 20px; justify-content: center;
  }
  .wurthle-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .wurthle-tile {
    width: 60px; height: 60px;
    border: 2px solid var(--line-2);
    border-radius: var(--radius-sm);
    display: flex; align-items: center; justify-content: center;
    font-size: 30px; font-weight: 700; text-transform: uppercase;
    background: transparent; color: var(--ink);
    transition: transform 0.1s var(--ease);
    letter-spacing: 0;
  }
  .wurthle-tile.filled {
    border-color: var(--ink-2);
    animation: tilePop 0.12s var(--ease);
  }
  .wurthle-tile.flipping { animation: flip 0.6s var(--ease) forwards; }
  .wurthle-row.shake { animation: shake 0.5s; }
  .wurthle-row.bounce .wurthle-tile { animation: bounce 1s var(--ease) forwards; }
  @keyframes tilePop { 0% { transform: scale(0.9); } 60% { transform: scale(1.06); } 100% { transform: scale(1); } }
  @keyframes flip {
    0%   { transform: rotateX(0); }
    45%  { transform: rotateX(-90deg); background: transparent; color: var(--ink); border-color: var(--ink-2); }
    55%  { transform: rotateX(-90deg); }
    100% { transform: rotateX(0); }
  }
  @keyframes shake {
    10%, 90% { transform: translateX(-1px); }
    20%, 80% { transform: translateX(2px); }
    30%, 50%, 70% { transform: translateX(-5px); }
    40%, 60% { transform: translateX(5px); }
  }
  @keyframes bounce {
    0%, 20% { transform: translateY(0); }
    40%     { transform: translateY(-28px); }
    50%     { transform: translateY(6px); }
    60%     { transform: translateY(-16px); }
    80%     { transform: translateY(3px); }
    100%    { transform: translateY(0); }
  }

  /* ─── Keyboard ───────────────────────────────────────────── */
  #keyboard { display: flex; flex-direction: column; gap: 6px; }
  .kb-row { display: flex; gap: 5px; justify-content: center; }
  .wurthle-key {
    height: 54px;
    min-width: 32px;
    border: none; border-radius: 7px;
    background: var(--bg-chip);
    color: var(--ink);
    font-weight: 600; font-size: 14px;
    cursor: pointer;
    text-transform: uppercase;
    transition: all 0.15s var(--ease);
    flex: 1;
    letter-spacing: 0.02em;
  }
  .wurthle-key:hover { background: #E3E0D9; transform: translateY(-1px); }
  .wurthle-key:active { transform: translateY(0); }
  .wurthle-key.wide { font-size: 11px; flex: 1.5; letter-spacing: 0.04em; }

  /* ─── End-of-game panel ──────────────────────────────────── */
  .end-panel {
    display: none;
    margin-top: 20px;
    padding: 18px 20px;
    background: var(--surface);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    position: relative;
    overflow: hidden;
  }
  .end-panel::before {
    content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px;
    background: var(--wurth-red);
  }
  .end-status { font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
  .end-points { font-size: 12.5px; color: var(--muted); margin: 4px 0 14px; }
  .end-points strong { color: var(--wurth-red); font-weight: 600; }
  .end-actions { display: flex; gap: 8px; flex-wrap: wrap; }

  .btn {
    height: 40px; padding: 0 18px;
    border-radius: 100px; border: none;
    font-size: 12.5px; font-weight: 600;
    cursor: pointer;
    transition: all 0.15s var(--ease);
    letter-spacing: 0.01em;
  }
  .btn-primary { background: var(--wurth-red); color: #fff; }
  .btn-primary:hover { background: var(--wurth-red-dk); transform: translateY(-1px); box-shadow: 0 4px 10px rgba(204,0,0,0.2); }
  .btn-ghost {
    background: transparent; color: var(--ink);
    border: 1px solid var(--line-2);
  }
  .btn-ghost:hover { background: var(--bg-chip); }

  /* ─── Account tab ────────────────────────────────────────── */
  .card {
    background: var(--surface);
    border-radius: var(--radius);
    padding: 20px;
    margin-bottom: 14px;
    box-shadow: var(--shadow-sm);
  }
  .card-label {
    font-size: 10.5px; font-weight: 500;
    text-transform: uppercase; letter-spacing: 0.1em;
    color: var(--muted); margin-bottom: 10px;
  }
  .big-balance {
    font-size: 36px; font-weight: 700;
    color: var(--wurth-red); line-height: 1;
    letter-spacing: -0.03em;
    font-feature-settings: 'ss01';
  }
  .big-balance-sub { font-size: 12.5px; color: var(--muted); margin-top: 8px; }
  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .stat-cell { text-align: left; }
  .stat-cell-val { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
  .stat-cell-label { font-size: 10.5px; color: var(--muted); margin-top: 2px; }

  .activity-row {
    display: flex; justify-content: space-between; align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
  }
  .activity-row:last-child { border-bottom: none; }
  .activity-label { line-height: 1.3; }
  .activity-date { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .activity-amt { font-weight: 600; font-size: 13px; }
  .activity-amt.plus { color: var(--ink); }
  .activity-amt.minus { color: var(--wurth-red); }
  .empty-note { color: var(--muted); font-style: italic; padding: 8px 0; font-size: 12.5px; }

  /* ─── Opt-in toggle ──────────────────────────────────────── */
  .opt-row {
    display: flex; justify-content: space-between; align-items: center;
    gap: 14px;
  }
  .opt-text { flex: 1; min-width: 0; }
  .opt-title { font-size: 13.5px; font-weight: 500; margin-bottom: 2px; }
  .opt-sub { font-size: 11.5px; color: var(--muted); line-height: 1.4; }
  .toggle {
    position: relative; width: 46px; height: 26px;
    background: var(--line-2); border-radius: 100px;
    cursor: pointer; flex-shrink: 0;
    transition: background 0.2s var(--ease);
  }
  .toggle::after {
    content: ''; position: absolute;
    top: 3px; left: 3px;
    width: 20px; height: 20px;
    background: #fff; border-radius: 50%;
    transition: transform 0.2s var(--ease);
    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
  }
  .toggle.on { background: var(--wurth-red); }
  .toggle.on::after { transform: translateX(20px); }

  /* ─── Leaderboard ────────────────────────────────────────── */
  .lb-hero {
    background: linear-gradient(135deg, #1a1a1a 0%, #2a1414 100%);
    color: #fff;
    border-radius: var(--radius-lg);
    padding: 22px 20px;
    margin-bottom: 16px;
    position: relative;
    overflow: hidden;
    box-shadow: var(--shadow-md);
  }
  .lb-hero::after {
    content: ''; position: absolute;
    top: -40px; right: -40px;
    width: 180px; height: 180px;
    background: radial-gradient(circle, rgba(204,0,0,0.4) 0%, transparent 70%);
    pointer-events: none;
  }
  .lb-hero-eyebrow {
    font-size: 10px; font-weight: 600; letter-spacing: 0.14em;
    text-transform: uppercase; color: #FF6060;
    margin-bottom: 8px;
  }
  .lb-hero-title { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; }
  .lb-hero-sub { font-size: 12.5px; color: rgba(255,255,255,0.7); margin-top: 8px; line-height: 1.5; }
  .lb-hero-stats { display: flex; gap: 18px; margin-top: 16px; }
  .lb-stat-val { font-size: 20px; font-weight: 700; letter-spacing: -0.01em; }
  .lb-stat-label { font-size: 10.5px; color: rgba(255,255,255,0.6); text-transform: uppercase; letter-spacing: 0.08em; }

  .lb-list { background: var(--surface); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow-sm); }
  .lb-row {
    display: grid;
    grid-template-columns: 42px 1fr auto;
    align-items: center;
    gap: 10px;
    padding: 11px 16px;
    border-bottom: 1px solid var(--line);
    font-size: 13.5px;
    transition: background 0.15s var(--ease);
  }
  .lb-row:last-child { border-bottom: none; }
  .lb-row.is-me {
    background: #FFF7F0;
    border-left: 3px solid var(--wurth-red);
    padding-left: 13px;
  }
  .lb-rank {
    font-size: 13px; font-weight: 600;
    color: var(--muted);
    letter-spacing: -0.01em;
    text-align: center;
  }
  .lb-row.top-1 .lb-rank,
  .lb-row.top-2 .lb-rank,
  .lb-row.top-3 .lb-rank {
    display: inline-flex; align-items: center; justify-content: center;
    width: 26px; height: 26px; border-radius: 50%;
    color: #fff; font-weight: 700; font-size: 12px;
    margin-left: 8px;
  }
  .lb-row.top-1 .lb-rank { background: linear-gradient(135deg, #D4AF37, #B8912E); }
  .lb-row.top-2 .lb-rank { background: linear-gradient(135deg, #B5B5B5, #8E8E8E); }
  .lb-row.top-3 .lb-rank { background: linear-gradient(135deg, #CD7F32, #A4652B); }
  .lb-name { font-weight: 500; letter-spacing: -0.005em; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; }
  .lb-months { display: flex; gap: 8px; margin-bottom: 12px; overflow-x: auto; scrollbar-width: none; }
  .lb-months::-webkit-scrollbar { display: none; }
  .lb-months:empty { display: none; }
  .lb-month {
    flex-shrink: 0; cursor: pointer; font-family: var(--font-body); font-size: 14px;
    border: 1px solid var(--line-2); background: var(--surface); color: var(--ink-2);
    border-radius: 100px; padding: 7px 14px; transition: all 0.15s var(--ease);
  }
  .lb-month small { font-size: 12px; color: var(--muted); margin-left: 5px; }
  .lb-month.active { background: var(--ink); border-color: var(--ink); color: #fff; }
  .lb-month.active small { color: rgba(255,255,255,0.7); }
  .lb-badges { display: inline-flex; align-items: center; gap: 3px; font-style: normal; }
  .lb-badge { width: 26px; height: 26px; object-fit: contain; display: block; }
  .lb-trophy { display: inline-flex; align-items: center; gap: 2px; font-style: normal; cursor: default; }
  .lb-trophy svg { width: 24px; height: 24px; display: block; }
  .lb-trophy small { font-family: var(--font-head); font-weight: 800; font-size: 13px; color: #A8871C; }
  .lb-name.anon { color: var(--muted-2); font-style: italic; font-weight: 400; }
  .lb-me-chip {
    display: inline-block; margin-left: 6px;
    padding: 1px 7px; border-radius: 100px;
    background: var(--wurth-red); color: #fff;
    font-size: 9.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
    vertical-align: 1px;
  }
  .lb-points {
    font-weight: 600; font-size: 14px; color: var(--ink);
    letter-spacing: -0.01em;
  }
  .lb-points-sub { font-size: 10px; color: var(--muted-2); font-weight: 400; margin-left: 2px; }

  .lb-cutoff {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 16px;
    background: var(--bg-chip);
    font-size: 10.5px; font-weight: 500;
    color: var(--muted);
    text-transform: uppercase; letter-spacing: 0.1em;
  }
  .lb-cutoff::before, .lb-cutoff::after {
    content: ''; flex: 1; height: 1px; background: var(--line-2);
  }
  .lb-pinned {
    margin-top: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    overflow: hidden;
    box-shadow: var(--shadow-sm);
  }
  .lb-pinned-label {
    font-size: 10px; font-weight: 500;
    text-transform: uppercase; letter-spacing: 0.1em;
    color: var(--muted);
    padding: 10px 16px 2px;
  }

  .lb-empty {
    background: var(--surface);
    border-radius: var(--radius);
    padding: 32px 20px;
    text-align: center;
    box-shadow: var(--shadow-sm);
  }
  .lb-empty-title { font-size: 15px; font-weight: 600; margin-bottom: 6px; }
  .lb-empty-sub { font-size: 12.5px; color: var(--muted); line-height: 1.5; max-width: 320px; margin: 0 auto; }

  .lb-optin-prompt {
    background: #FFF7F0;
    border: 1px solid #FFDDC2;
    border-radius: var(--radius);
    padding: 14px 16px;
    margin-bottom: 14px;
    display: flex; gap: 12px; align-items: center;
    font-size: 13px;
  }
  .lb-optin-icon {
    width: 32px; height: 32px; border-radius: 50%;
    background: var(--wurth-red); color: #fff;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; font-weight: 700;
  }
  .lb-optin-text { flex: 1; }
  .lb-optin-text strong { font-weight: 600; }
  .lb-optin-text .small { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
  .lb-optin-cta {
    padding: 7px 14px;
    background: var(--ink); color: #fff;
    border: none; border-radius: 100px;
    font-size: 11.5px; font-weight: 600; cursor: pointer;
    letter-spacing: 0.02em;
  }
  .lb-optin-cta:hover { background: var(--wurth-red); }

  /* ─── Login screen ───────────────────────────────────────── */
  .login-screen {
    display: none; flex-direction: column; align-items: center;
    padding: 64px 24px;
  }
  .login-screen.show { display: flex; }
  .login-logo { width: 200px; height: auto; display: block; margin-bottom: 28px; }
  .login-title { font-size: 26px; font-weight: 700; margin-bottom: 8px; letter-spacing: -0.02em; }
  .auth-tabs {
    display: flex; width: 100%; max-width: 320px;
    background: var(--surface); border-radius: 100px; padding: 4px;
    box-shadow: var(--shadow-sm); margin-bottom: 18px;
  }
  .auth-tab {
    flex: 1; padding: 9px 6px; border: none; background: transparent;
    font-size: 13px; font-weight: 500; color: var(--muted);
    border-radius: 100px; cursor: pointer; transition: all 0.2s var(--ease);
  }
  .auth-tab.active { background: var(--ink); color: #fff; }
  .auth-form:not(.active) { display: none; }
  .field-hint { font-size: 11.5px; color: var(--muted); margin: -4px 2px 2px; line-height: 1.4; }
  .login-sub {
    font-size: 13.5px; color: var(--muted);
    margin-bottom: 26px; text-align: center;
    line-height: 1.5; max-width: 320px;
  }
  .login-form { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 320px; }
  .login-form input {
    padding: 13px 16px;
    border: 1px solid var(--line-2);
    border-radius: var(--radius-sm);
    font-size: 14px; font-family: inherit;
    outline: none;
    background: var(--surface);
    transition: all 0.15s var(--ease);
  }
  .login-form input:focus { border-color: var(--wurth-red); box-shadow: 0 0 0 3px rgba(204,0,0,0.1); }
  .login-form button {
    padding: 13px;
    background: var(--wurth-red); color: #fff;
    border: none; border-radius: var(--radius-sm);
    font-size: 13.5px; font-weight: 600; cursor: pointer;
    letter-spacing: 0.02em;
    transition: all 0.15s var(--ease);
    margin-top: 4px;
  }
  .login-form button:hover { background: var(--wurth-red-dk); transform: translateY(-1px); box-shadow: 0 4px 12px rgba(204,0,0,0.2); }
  .login-form button:disabled { background: var(--line); color: var(--muted); cursor: not-allowed; transform: none; box-shadow: none; }
  .login-error { color: var(--wurth-red); font-size: 12px; min-height: 16px; text-align: center; }

  /* ─── Overlays ───────────────────────────────────────────── */
  .overlay-dim {
    position: fixed; inset: 0;
    background: rgba(16,16,14,0.4);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 90; display: none;
    animation: fadeIn 0.2s var(--ease);
  }
  .overlay-dim.show { display: block; }
  .overlay-panel {
    position: fixed; top: 50%; left: 50%;
    transform: translate(-50%, -50%);
    width: 92%; max-width: 440px; max-height: 88vh;
    background: var(--surface);
    border-radius: var(--radius-lg);
    z-index: 95; display: none; overflow: hidden;
    box-shadow: var(--shadow-lg);
    flex-direction: column;
  }
  .overlay-panel.show { display: flex; animation: fadeIn 0.25s var(--ease); }
  .overlay-header {
    display: flex; justify-content: space-between; align-items: center;
    padding: 18px 22px;
    border-bottom: 1px solid var(--line);
    flex-shrink: 0;
  }
  .overlay-title { font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
  .overlay-body { padding: 18px 22px 24px; overflow-y: auto; }
  .overlay-close {
    background: var(--bg-chip); border: none; cursor: pointer;
    font-size: 20px; color: var(--muted); line-height: 1;
    width: 32px; height: 32px;
    display: flex; align-items: center; justify-content: center;
    border-radius: 50%;
    transition: all 0.15s var(--ease);
  }
  .overlay-close:hover { background: var(--ink); color: #fff; }

  .example-tile {
    display: inline-flex; align-items: center; justify-content: center;
    width: 32px; height: 32px; border-radius: var(--radius-sm);
    font-weight: 700; font-size: 15px; text-transform: uppercase;
    margin-right: 4px;
  }
  .ex-row { margin-bottom: 14px; }
  .ex-tiles { margin-bottom: 6px; }
  .ex-caption { font-size: 12.5px; line-height: 1.4; color: var(--ink-2); }
  .ex-caption strong { font-weight: 600; }
  .help-section {
    margin-top: 16px; padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  .help-table { width: 100%; font-size: 12.5px; border-collapse: collapse; }
  .help-table td { padding: 5px 0; }
  .help-table td:first-child { color: var(--muted); }
  .help-table td:last-child { text-align: right; font-weight: 600; letter-spacing: -0.005em; }

  .dist-row {
    display: flex; align-items: center; gap: 10px;
    font-size: 12.5px; margin-bottom: 4px;
  }
  .dist-idx { width: 14px; font-weight: 600; color: var(--muted); }
  .dist-bar {
    flex: 1; background: var(--muted-2); color: #fff;
    padding: 3px 10px; border-radius: var(--radius-sm);
    min-width: 28px; text-align: right; font-weight: 600; font-size: 12px;
    transition: width 0.5s var(--ease), background 0.3s var(--ease);
  }
  .dist-bar.highlight { background: var(--tile-correct); color: var(--ink); }

  .app-shell { display: none; }
  .app-shell.show { display: block; }
  .footer-note {
    text-align: center; margin-top: 32px; padding-top: 18px;
    border-top: 1px solid var(--line);
    font-size: 11px; color: var(--muted-2);
    letter-spacing: 0.02em;
  }
  .footer-note a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }

  /* ─── Würth type: Extra Bold Condensed for headings, numbers, tiles
     and buttons; everything else stays in Wuerth Book (set on body). ── */
  .brand-title, .login-title, .overlay-title, .lb-hero-title, .lb-empty-title,
  .end-status, .card-label, .lb-hero-eyebrow, .opt-title,
  .big-balance, .stat-cell-val, .stat-chip-val, .lb-stat-val, .balance-val,
  .lb-rank, .lb-points, .avatar,
  .wurthle-tile, .example-tile, .wurthle-key, .dist-bar,
  .btn, .login-form button, .lb-optin-cta, .lb-me-chip,
  .promo-title, .promo-badge,
  .bd-total, .bd-name, .podium-title, .bm-name {
    font-family: var(--font-head);
    font-weight: 800;
    letter-spacing: 0.01em;
  }
  .brand-title   { font-size: 36px; }
  .login-title   { font-size: 36px; }
  .overlay-title { font-size: 21px; }
  .lb-hero-title { font-size: 27px; line-height: 1.1; }
  .end-status    { font-size: 21px; }
  .card-label    { font-size: 12.5px; letter-spacing: 0.06em; }
  .opt-title { font-size: 16px; }
  .big-balance   { font-size: 42px; }
  .stat-cell-val { font-size: 26px; }
  .wurthle-tile  { font-size: 34px; }
  .wurthle-key   { font-size: 17px; letter-spacing: 0.03em; }
  .wurthle-key.wide { font-size: 13px; }
  .btn, .login-form button, .lb-optin-cta { font-size: 15px; letter-spacing: 0.03em; }

  /* Wuerth Book runs small next to the old DM Sans sizes */
  .login-sub { font-size: 15px; }
  .login-form input { font-size: 15px; }
  .auth-tab, .tab-btn { font-size: 14px; }
  .field-hint, .account-sub, .brand-sub, .end-points, .opt-sub, .lb-hero-sub { font-size: 13px; }
  .account-name, .activity-row, .lb-row, .ex-caption { font-size: 14.5px; }

  .terms-link { margin-top: 22px; font-size: 13.5px; color: var(--muted); text-decoration: underline; text-underline-offset: 3px; }
  .terms-link:hover { color: var(--ink); }
  .lb-hero-sub a { color: #fff; text-decoration: underline; text-underline-offset: 2px; }
  .opt-sub a, .lb-optin-text a { color: var(--ink); text-decoration: underline; text-underline-offset: 2px; }
  .pw-intro { font-size: 14.5px; color: var(--ink-2); margin-bottom: 14px; line-height: 1.5; }
  .pw-intro:empty { display: none; }
  .pw-form { max-width: none; }
  #change-pw-btn { flex-shrink: 0; }

  /* ─── Badges ─────────────────────────────────────────────── */
  .bd-total { font-size: 46px; line-height: 1; position: relative; z-index: 1; }
  .bd-total small { font-size: 18px; color: rgba(255,255,255,0.7); margin-left: 4px; }
  .bd-next { font-size: 15px; margin-top: 12px; position: relative; z-index: 1; }
  .bd-progress {
    height: 10px; background: rgba(255,255,255,0.16); border-radius: 100px;
    margin-top: 10px; overflow: hidden; position: relative; z-index: 1;
  }
  .bd-progress-fill { height: 100%; width: 0; background: var(--wurth-red); border-radius: 100px; transition: width 0.7s var(--ease); }
  .bd-progress-ends { display: flex; justify-content: space-between; font-size: 12px; color: rgba(255,255,255,0.6); margin-top: 6px; position: relative; z-index: 1; }
  .bd-list { display: grid; gap: 12px; margin-bottom: 14px; }
  .bd-card {
    display: flex; gap: 14px; align-items: center; position: relative; overflow: hidden;
    background: var(--surface); border-radius: var(--radius); padding: 14px 16px; box-shadow: var(--shadow-sm);
  }
  .bd-card.unlocked::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--wurth-red); }
  .bd-img { width: 92px; height: 92px; flex-shrink: 0; position: relative; }
  .bd-img img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .bd-card.locked .bd-img img { filter: grayscale(1); opacity: 0.35; }
  .bd-lock {
    position: absolute; right: 0; bottom: 2px; width: 28px; height: 28px; border-radius: 50%;
    background: var(--ink); color: #fff; display: flex; align-items: center; justify-content: center;
  }
  .bd-info { flex: 1; min-width: 0; }
  .bd-name { font-size: 21px; line-height: 1.05; }
  .bd-meta { font-size: 12.5px; color: var(--muted); margin-top: 3px; }
  .bd-card.unlocked .bd-meta { color: var(--wurth-red); }
  .bd-reward { font-size: 14px; color: var(--ink-2); margin-top: 6px; line-height: 1.35; }
  .bd-code {
    display: flex; align-items: center; gap: 8px; margin-top: 10px;
    background: var(--bg-chip); border-radius: var(--radius-sm); padding: 5px 5px 5px 12px;
  }
  .bd-code code { flex: 1; min-width: 0; font-family: Consolas, 'Courier New', monospace; font-size: 16px; letter-spacing: 0.04em; overflow-wrap: anywhere; user-select: all; -webkit-user-select: all; }
  .bd-copy { height: 32px; padding: 0 14px; font-size: 14px; flex-shrink: 0; }
  .bd-pending { margin-top: 8px; font-size: 13px; color: var(--muted); font-style: italic; line-height: 1.4; }
  .bd-shop { display: inline-block; margin-top: 8px; font-size: 13px; color: var(--wurth-red); text-decoration: underline; text-underline-offset: 2px; }
  .podium-row { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
  .podium-row:last-child { border-bottom: none; }
  .podium-medal { width: 52px; height: 52px; flex-shrink: 0; }
  .podium-medal svg { display: block; width: 100%; height: 100%; }
  .podium-title { font-size: 18px; line-height: 1.1; }
  .podium-sub { font-size: 12.5px; color: var(--muted); margin-top: 2px; }
  .bd-note { font-size: 13px; color: var(--muted); line-height: 1.5; }
  .end-badge { font-size: 13px; color: var(--ink-2); margin: -6px 0 14px; }
  .end-badge:empty { display: none; }
  .end-badge a { color: var(--wurth-red); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  .bm-body { text-align: center; }
  .bm-img { width: 172px; height: 172px; margin: 2px auto 8px; animation: badgePop 0.6s var(--ease); }
  .bm-img img, .bm-img svg { width: 100%; height: 100%; object-fit: contain; display: block; }
  @keyframes badgePop {
    0% { transform: scale(0.6) rotate(-6deg); opacity: 0; }
    60% { transform: scale(1.06) rotate(2deg); opacity: 1; }
    100% { transform: scale(1) rotate(0); }
  }
  .bm-name { font-size: 30px; line-height: 1.05; }
  .bm-text { font-size: 14.5px; color: var(--ink-2); margin-top: 6px; line-height: 1.45; }
  .bm-text strong { font-family: var(--font-head); font-weight: 800; font-size: 18px; color: var(--wurth-red); letter-spacing: 0.01em; }
  .bm-body .bd-code { text-align: left; margin-top: 14px; }
  .bm-actions { margin-top: 18px; display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }

  /* ─── December: festive touches (body.festive) ───────────── */
  .title-word { position: relative; display: inline-block; }
  .festive .title-word::before {
    content: ''; position: absolute; pointer-events: none;
    left: -0.16em; top: -0.36em; width: 0.66em; height: 0.56em; transform: rotate(-16deg);
    background: no-repeat center / contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 54'%3E%3Cpath d='M8 42 Q18 8 44 6 Q60 6 57 27 Q52 15 42 17 Q34 21 34 42 Z' fill='%23CC0000'/%3E%3Crect x='3' y='37' width='40' height='13' rx='6.5' fill='%23FFFFFF' stroke='%23E0DDD6' stroke-width='1.5'/%3E%3Ccircle cx='56' cy='30' r='6.5' fill='%23FFFFFF' stroke='%23E0DDD6' stroke-width='1.5'/%3E%3C/svg%3E");
  }
  .festive .lb-hero::before {
    content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 0; opacity: 0.75;
    background-image:
      radial-gradient(3px 3px at 20px 30px, #fff 40%, transparent),
      radial-gradient(2px 2px at 90px 110px, #fff 40%, transparent),
      radial-gradient(3px 3px at 140px 60px, #fff 40%, transparent),
      radial-gradient(2px 2px at 60px 150px, #fff 40%, transparent),
      radial-gradient(2.5px 2.5px at 115px 15px, #fff 40%, transparent),
      radial-gradient(4px 4px at 40px 80px, #fff 40%, transparent),
      radial-gradient(3px 3px at 190px 200px, #fff 40%, transparent),
      radial-gradient(3.5px 3.5px at 120px 170px, #fff 40%, transparent);
    background-size: 160px 160px, 160px 160px, 160px 160px, 160px 160px, 160px 160px, 240px 240px, 240px 240px, 240px 240px;
    animation: wurthleSnow 14s linear infinite;
  }
  .festive .lb-hero > * { position: relative; z-index: 1; }
  /* Christmas doodle pattern behind the writing, darkened so white text stays readable */
  .festive .lb-hero {
    background:
      linear-gradient(160deg, rgba(58, 0, 6, 0.62) 0%, rgba(30, 0, 3, 0.74) 100%),
      #8E0B13 url('/festive/xmas-pattern.webp') center / cover no-repeat;
  }
  .festive .lb-hero-eyebrow { color: #FFD37A; }
  .festive .bd-progress { background: rgba(255, 255, 255, 0.24); }
  .festive .bd-progress-fill { background: #FFD37A; }
  @keyframes wurthleSnow {
    from { background-position: 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0; }
    to { background-position: 0 160px, 0 160px, 0 160px, 0 160px, 0 160px, 0 240px, 0 240px, 0 240px; }
  }
  @media (prefers-reduced-motion: reduce) { .festive .lb-hero::before { animation: none; } }
  /* Checked squares become wrapped presents: ribbon cross under the letter, bow on top */
  .festive .wurthle-tile.wrapped { position: relative; isolation: isolate; }
  .festive .wurthle-tile.wrapped::before {
    content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
    background:
      linear-gradient(to right, transparent 42%, rgba(255,255,255,0.5) 42%, rgba(255,255,255,0.5) 58%, transparent 58%),
      linear-gradient(to bottom, transparent 42%, rgba(255,255,255,0.5) 42%, rgba(255,255,255,0.5) 58%, transparent 58%);
  }
  .festive .wurthle-tile.wrapped::after {
    content: ''; position: absolute; left: 50%; top: -10px; width: 28px; height: 16px; transform: translateX(-50%); pointer-events: none;
    background: no-repeat center / contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 18'%3E%3Cpath d='M16 11 C10 0 1 2 3.5 8.5 C5 12.5 12 12.5 16 11Z' fill='%23FFD37A' stroke='%23A8871C' stroke-width='1.3'/%3E%3Cpath d='M16 11 C22 0 31 2 28.5 8.5 C27 12.5 20 12.5 16 11Z' fill='%23FFD37A' stroke='%23A8871C' stroke-width='1.3'/%3E%3Ccircle cx='16' cy='11' r='3.4' fill='%23F2B632' stroke='%23A8871C' stroke-width='1.3'/%3E%3C/svg%3E");
  }
  .festive .wurthle-tile.wrapped { text-shadow: 0 1px 2px rgba(0,0,0,0.28); }
  .festive-only { display: none; }
  .festive .festive-only { display: inline; }

  /* Small phones (320–360px wide): keep the board and keyboard on screen */
  @media (max-width: 360px) {
    .wurthle-wrap { padding: 14px 8px 48px; }
    .wurthle-tile { width: 52px; height: 52px; font-size: 30px; }
    .kb-row { gap: 4px; }
    .wurthle-key { min-width: 0; height: 50px; font-size: 15px; }
    .wurthle-key.wide { font-size: 11px; }
    .account-bar { padding: 12px; }
    .tab-btn { font-size: 13px; padding: 10px 2px; }
    .bd-img { width: 72px; height: 72px; }
    .bd-card { padding: 12px; gap: 10px; }
    .bd-name { font-size: 19px; }
  }
</style>
</head>
<body>

<div class="wurthle-wrap">

  <!-- ─── Login screen ─── -->
  <div id="login-screen" class="login-screen">
    <img class="login-logo" src="${WURTH_LOGO_SRC}" alt="Würth" />
    <div class="login-title"><span class="title-word">Würthle</span></div>
    <div class="login-sub">Play the daily word puzzle and collect loyalty points with your Würth customer number.</div>

    <div class="auth-tabs" role="tablist">
      <button type="button" class="auth-tab active" data-auth="login" role="tab">Sign in</button>
      <button type="button" class="auth-tab" data-auth="register" role="tab">Create account</button>
    </div>

    <form class="login-form auth-form active" id="login-form" novalidate>
      <input type="text" id="login-customer" placeholder="Customer number, e.g. 3081234…" inputmode="numeric" autocomplete="username" />
      <input type="password" id="login-password" placeholder="Password" autocomplete="current-password" />
      <button type="submit" id="login-btn">Sign in &amp; play</button>
      <div class="login-error" id="login-error"></div>
    </form>

    <form class="login-form auth-form" id="register-form" novalidate>
      <input type="text" id="reg-customer" placeholder="Customer number, e.g. 3081234…" inputmode="numeric" autocomplete="username" />
      <div class="field-hint">Your Würth customer number — it starts with 308.</div>
      <input type="text" id="reg-name" placeholder="Your name" autocomplete="name" maxlength="60" />
      <div class="field-hint">Shown as e.g. “Jamie B.” if you join the leaderboard.</div>
      <input type="password" id="reg-password" placeholder="Create a password (8+ characters)" autocomplete="new-password" />
      <input type="password" id="reg-password2" placeholder="Confirm password" autocomplete="new-password" />
      <button type="submit" id="register-btn">Create account &amp; play</button>
      <div class="login-error" id="register-error"></div>
    </form>
    <a class="terms-link" href="/wurthle/terms">Terms &amp; Conditions</a>
  </div>

  <!-- ─── Main app shell ─── -->
  <div class="app-shell" id="app-shell">

    <div class="account-bar">
      <div class="account-left">
        <div class="avatar" id="user-avatar">?</div>
        <div>
          <div class="account-name" id="user-name">—</div>
          <div class="account-sub" id="user-email">—</div>
          <button class="logout-link" id="logout-btn">Sign out</button>
        </div>
      </div>
      <div class="balance-pill">
        <span class="balance-label">Points</span>
        <span class="balance-val" id="balance-val">0 pts</span>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn active" data-tab="game">Puzzle</button>
      <button class="tab-btn" data-tab="leaderboard">Leaderboard</button>
      <button class="tab-btn" data-tab="badges">Badges</button>
      <button class="tab-btn" data-tab="account">Account</button>
    </div>

    <div id="toast" class="wurthle-toast"></div>

    <!-- ─── Game tab ─── -->
    <div class="tab-panel active" id="tab-game">
      <div class="game-header">
        <button id="helpbtn" class="icon-btn" title="How to play" aria-label="How to play">?</button>
        <div class="brand-block">
          <div class="brand-title"><span class="title-word">W&uuml;rthle</span></div>
          <div class="brand-sub" id="datelabel">Daily word</div>
        </div>
        <button id="statsbtn" class="icon-btn" title="Statistics" aria-label="Statistics">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="20" x2="6" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="18" y1="20" x2="18" y2="14"/></svg>
        </button>
      </div>

      <div class="stat-row">
        <div class="stat-chips">
          <div class="stat-chip light">
            <div class="stat-chip-label">Streak</div>
            <div class="stat-chip-val" id="streak-val">0</div>
          </div>
          <div class="stat-chip dark" id="points-chip">
            <div class="stat-chip-label" id="points-label">Today</div>
            <div class="stat-chip-val" id="points-val">3 pts</div>
          </div>
        </div>
        <div class="puzzle-no" id="puzzle-no"></div>
      </div>

      <div id="promo-banner" class="promo-banner" role="status">
        <div class="promo-badge">2&times;</div>
        <div><div class="promo-title" id="promo-title"></div><div id="promo-text"></div></div>
      </div>

      <div id="board" class="wurthle-board"></div>
      <div id="keyboard"></div>

      <div id="endpanel" class="end-panel">
        <div id="endstatus" class="end-status"></div>
        <div id="endpoints" class="end-points"></div>
        <div id="endbadge" class="end-badge"></div>
        <div class="end-actions">
          <button id="sharebtn" class="btn btn-primary">Share result</button>
          <button id="gotoleaderboardbtn" class="btn btn-ghost">View leaderboard →</button>
        </div>
      </div>
    </div>

    <!-- ─── Leaderboard tab ─── -->
    <div class="tab-panel" id="tab-leaderboard">
      <div class="lb-months" id="lb-months" role="group" aria-label="Choose a month"></div>
      <div class="lb-hero">
        <div class="lb-hero-eyebrow" id="lb-eyebrow">This month’s leaderboard</div>
        <div class="lb-hero-title" id="lb-title">Finish in the top three to win a podium badge.</div>
        <div class="lb-hero-sub" id="lb-sub">Points you win this month count here. The leaderboard starts fresh on the 1st of every month.</div>
        <div class="lb-hero-stats">
          <div>
            <div class="lb-stat-val" id="lb-my-points">0</div>
            <div class="lb-stat-label" id="lb-my-label">Your points</div>
          </div>
          <div>
            <div class="lb-stat-val" id="lb-my-rank">—</div>
            <div class="lb-stat-label">Your rank</div>
          </div>
          <div>
            <div class="lb-stat-val" id="lb-total">0</div>
            <div class="lb-stat-label">Players</div>
          </div>
        </div>
      </div>

      <div id="lb-optin-prompt" class="lb-optin-prompt" style="display:none;">
        <div class="lb-optin-icon">!</div>
        <div class="lb-optin-text">
          <strong>You're not on the leaderboard yet.</strong>
          <div class="small">Opt in to show your name instead of “Anonymous player”. By opting in you agree to the <a href="/wurthle/terms" target="_blank" rel="noopener">terms</a>.</div>
        </div>
        <button class="lb-optin-cta" id="lb-optin-cta">Opt in</button>
      </div>

      <div id="lb-content"></div>
    </div>

    <!-- ─── Badges tab ─── -->
    <div class="tab-panel" id="tab-badges">
      <div class="lb-hero">
        <div class="lb-hero-eyebrow">Your Würthle points</div>
        <div class="bd-total"><span id="bd-total">0</span><small>pts</small></div>
        <div class="bd-next" id="bd-next"></div>
        <div class="bd-progress" id="bd-progress"><div class="bd-progress-fill" id="bd-progress-fill"></div></div>
        <div class="bd-progress-ends" id="bd-progress-ends"><span id="bd-from"></span><span id="bd-to"></span></div>
        <div class="lb-hero-sub">Your points add up month after month. Each badge unlocks once and comes with a reward for the Würth eShop.</div>
      </div>
      <div class="bd-list" id="bd-list"></div>
      <div class="card">
        <div class="card-label">Monthly podium</div>
        <div id="bd-podium"></div>
      </div>
    </div>

    <!-- ─── Account tab ─── -->
    <div class="tab-panel" id="tab-account">
      <div class="card">
        <div class="card-label">Your points</div>
        <div class="big-balance" id="acc-balance">0 pts</div>
      </div>

      <div class="card">
        <div class="card-label">Würthle stats</div>
        <div class="stats-grid">
          <div class="stat-cell"><div class="stat-cell-val" id="acc-played">0</div><div class="stat-cell-label">Played</div></div>
          <div class="stat-cell"><div class="stat-cell-val" id="acc-won">0</div><div class="stat-cell-label">Won</div></div>
          <div class="stat-cell"><div class="stat-cell-val" id="acc-streak">0</div><div class="stat-cell-label">Streak</div></div>
          <div class="stat-cell"><div class="stat-cell-val" id="acc-max">0</div><div class="stat-cell-label">Best</div></div>
        </div>
      </div>

      <div class="card">
        <div class="opt-row">
          <div class="opt-text">
            <div class="opt-title">Show my name on the leaderboard</div>
            <div class="opt-sub">Shown as e.g. “Jamie B.” instead of “Anonymous player”. By turning this on you agree to the <a href="/wurthle/terms" target="_blank" rel="noopener">Terms &amp; Conditions</a>. You can turn it off any time.</div>
          </div>
          <div class="toggle" id="optin-toggle" role="switch" aria-checked="false" tabindex="0"></div>
        </div>
      </div>

      <div class="card">
        <div class="opt-row">
          <div class="opt-text">
            <div class="opt-title">Password</div>
            <div class="opt-sub">Change the password you use to sign in.</div>
          </div>
          <button class="btn btn-ghost" id="change-pw-btn">Change</button>
        </div>
      </div>

      <div class="card">
        <div class="card-label">Recent activity</div>
        <div id="activity-list">
          <div class="empty-note">No activity yet — play today's puzzle to start earning.</div>
        </div>
      </div>
    </div>

    <div class="footer-note"><span class="festive-only">Merry Christmas · </span>Würth UK Ltd · <a href="/wurthle/terms">Terms &amp; Conditions</a></div>
  </div>
</div>

<div id="dimmer" class="overlay-dim"></div>

<!-- ─── Help modal ─── -->
<div id="helpmodal" class="overlay-panel">
  <div class="overlay-header">
    <div class="overlay-title">How to play</div>
    <button class="overlay-close" id="closehelpbtn" aria-label="Close">×</button>
  </div>
  <div class="overlay-body">
    <div style="font-size: 13.5px; margin-bottom: 14px; line-height: 1.5;">Guess the W&uuml;rthle in <strong>5 tries</strong>. Each guess must be a valid 5-letter word.</div>

    <div class="card-label">Examples</div>

    <div class="ex-row">
      <div class="ex-tiles">
        <span class="example-tile" style="background: #B9C900;">D</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">R</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">I</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">L</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">L</span>
      </div>
      <div class="ex-caption"><strong>D</strong> is in the correct spot.</div>
    </div>

    <div class="ex-row">
      <div class="ex-tiles">
        <span class="example-tile" style="border: 2px solid #2C2C2A;">B</span>
        <span class="example-tile" style="background: #009EE0; color: #fff;">R</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">A</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">C</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">E</span>
      </div>
      <div class="ex-caption"><strong>R</strong> is in the word, wrong spot.</div>
    </div>

    <div class="ex-row">
      <div class="ex-tiles">
        <span class="example-tile" style="border: 2px solid #2C2C2A;">G</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">A</span>
        <span class="example-tile" style="background: #CC0000; color: #fff;">U</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">G</span>
        <span class="example-tile" style="border: 2px solid #2C2C2A;">E</span>
      </div>
      <div class="ex-caption"><strong>U</strong> is not in the word.</div>
    </div>

    <div class="help-section">
      <div class="card-label">Earn loyalty points</div>
      <table class="help-table">
        <tr><td>Daily solve</td><td>3 pts</td></tr>
        <tr><td>7-day streak</td><td>4 pts</td></tr>
        <tr><td>14-day streak</td><td>5 pts</td></tr>
        <tr><td>21-day streak</td><td>6 pts</td></tr>
        <tr><td>Double points day</td><td>2&times; pts</td></tr>
      </table>
    </div>

    <div class="help-section">
      <div class="card-label">Unlock badges</div>
      <table class="help-table">
        ${MILESTONES.map((m) => `<tr><td>${m.name} · ${m.monthly ? "free gift" : m.reward.replace(" your next eShop order", "")}</td><td>${m.points} pts</td></tr>`).join("\n        ")}
        <tr><td>Top three of the month</td><td>Podium badge</td></tr>
      </table>
      <div style="font-size: 12.5px; color: var(--muted); margin-top: 6px; line-height: 1.45;">Points add up across months. Each badge unlocks once.</div>
    </div>
  </div>
</div>

<!-- ─── Stats modal ─── -->
<div id="statsmodal" class="overlay-panel">
  <div class="overlay-header">
    <div class="overlay-title">Statistics</div>
    <button class="overlay-close" id="closestatsbtn" aria-label="Close">×</button>
  </div>
  <div class="overlay-body">
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px;">
      <div style="text-align: center;"><div class="stat-cell-val" id="s-played">0</div><div class="stat-cell-label">Played</div></div>
      <div style="text-align: center;"><div class="stat-cell-val" id="s-winpct">0</div><div class="stat-cell-label">Win %</div></div>
      <div style="text-align: center;"><div class="stat-cell-val" id="s-streak">0</div><div class="stat-cell-label">Current</div></div>
      <div style="text-align: center;"><div class="stat-cell-val" id="s-max">0</div><div class="stat-cell-label">Max</div></div>
    </div>
    <div class="card-label">Guess distribution</div>
    <div id="distribution"></div>
  </div>
</div>

<!-- ─── Badge unlocked ─── -->
<div id="badgemodal" class="overlay-panel" role="dialog" aria-modal="true" aria-labelledby="bm-name">
  <div class="overlay-header">
    <div class="overlay-title" id="bm-title">Badge unlocked</div>
    <button class="overlay-close" id="closebadgebtn" aria-label="Close">×</button>
  </div>
  <div class="overlay-body bm-body">
    <div class="bm-img" id="bm-img"></div>
    <div class="bm-name" id="bm-name"></div>
    <div class="bm-text" id="bm-text"></div>
    <div id="bm-code"></div>
    <div class="bm-actions"><button class="btn btn-primary" id="bm-see">See my badges</button></div>
  </div>
</div>

<!-- ─── Password modal ─── -->
<div id="pwmodal" class="overlay-panel" role="dialog" aria-modal="true">
  <div class="overlay-header">
    <div class="overlay-title" id="pw-title">Change password</div>
    <button class="overlay-close" id="closepwbtn" aria-label="Close">×</button>
  </div>
  <div class="overlay-body">
    <div class="pw-intro" id="pw-intro"></div>
    <form class="login-form pw-form" id="pw-form" novalidate>
      <input type="password" id="pw-current" placeholder="Current password" autocomplete="current-password" />
      <input type="password" id="pw-new" placeholder="New password (8+ characters)" autocomplete="new-password" />
      <input type="password" id="pw-new2" placeholder="Confirm new password" autocomplete="new-password" />
      <button type="submit" id="pw-submit">Save new password</button>
      <div class="login-error" id="pw-error"></div>
    </form>
  </div>
</div>

<script>
(function() {
  const API = window.location.origin + "/api/wurthle";
  const COLOURS = {
    correct: { bg: 'var(--tile-correct)', fg: 'var(--tile-correct-ink)' },
    present: { bg: 'var(--tile-present)', fg: 'var(--tile-present-ink)' },
    absent:  { bg: 'var(--tile-absent)',  fg: 'var(--tile-absent-ink)' }
  };
  const MAX_ATTEMPTS = 5;
  const TOKEN_KEY = 'wurthle_session';
  // Festive look in December; the sign-in screen goes by the device's date,
  // the game by the server's puzzle date (applyState).
  if (new Date().getMonth() === 11) document.body.classList.add('festive');
  try { localStorage.removeItem('wurthle_jwt'); } catch (e) {}

  // Storage can be blocked (private modes, strict settings); the game still works, you just sign in each visit.
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }
  let token = storeGet(TOKEN_KEY);
  let state = null;
  let tiles = [], rows = [];
  let currentRow = 0, currentCol = 0;
  let gameOver = false;
  let submitting = false;
  let answer = null;

  const keyStates = {};
  const keyEls = {};

  // ─── API helpers ──────────────────────────────────────────────────
  async function api(path, method, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(API + path, {
      method: method || 'GET',
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(function() { return {}; });
    if (!res.ok) {
      const err = new Error(data.error || 'Request failed');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ─── Auth ─────────────────────────────────────────────────────────
  function showLogin() {
    document.getElementById('login-screen').classList.add('show');
    document.getElementById('app-shell').classList.remove('show');
  }
  function showApp() {
    document.getElementById('login-screen').classList.remove('show');
    document.getElementById('app-shell').classList.add('show');
  }

  function showAuthForm(which) {
    document.querySelectorAll('.auth-tab').forEach(function(t) { t.classList.toggle('active', t.dataset.auth === which); });
    document.getElementById('login-form').classList.toggle('active', which === 'login');
    document.getElementById('register-form').classList.toggle('active', which === 'register');
    document.getElementById('login-error').textContent = '';
    document.getElementById('register-error').textContent = '';
  }
  document.querySelectorAll('.auth-tab').forEach(function(t) {
    t.addEventListener('click', function() { showAuthForm(t.dataset.auth); });
  });

  function cleanCustomerNumber(v) { return v.replace(/\\s+/g, ''); }
  const CUSTOMER_RE = /^308\\d{4,9}$/;

  async function startSession(data) {
    token = data.token;
    storeSet(TOKEN_KEY, token);
    ['login-password', 'reg-password', 'reg-password2'].forEach(function(id) { document.getElementById(id).value = ''; });
    await boot();
  }

  document.getElementById('login-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const customerNumber = cleanCustomerNumber(document.getElementById('login-customer').value);
    const password = document.getElementById('login-password').value;
    const btn = document.getElementById('login-btn');
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';
    if (!customerNumber || !password) { errEl.textContent = 'Enter your customer number and password.'; return; }
    btn.disabled = true; btn.textContent = 'Signing in…';
    try {
      await startSession(await api('/login', 'POST', { customerNumber: customerNumber, password: password }));
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = 'Sign in & play';
    }
  });

  document.getElementById('register-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const customerNumber = cleanCustomerNumber(document.getElementById('reg-customer').value);
    const name = document.getElementById('reg-name').value.trim();
    const password = document.getElementById('reg-password').value;
    const password2 = document.getElementById('reg-password2').value;
    const btn = document.getElementById('register-btn');
    const errEl = document.getElementById('register-error');
    errEl.textContent = '';
    if (!CUSTOMER_RE.test(customerNumber)) { errEl.textContent = 'Enter your Würth customer number — it starts with 308.'; return; }
    if (name.length < 2) { errEl.textContent = 'Enter your name.'; return; }
    if (password.length < 8) { errEl.textContent = 'Password must be at least 8 characters.'; return; }
    if (password !== password2) { errEl.textContent = 'Passwords don\\'t match.'; return; }
    btn.disabled = true; btn.textContent = 'Creating account…';
    try {
      await startSession(await api('/register', 'POST', { customerNumber: customerNumber, name: name, password: password }));
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = 'Create account & play';
    }
  });

  document.getElementById('logout-btn').addEventListener('click', function() {
    storeRemove(TOKEN_KEY);
    token = null;
    showAuthForm('login');
    showLogin();
  });

  // ─── Board / keyboard ────────────────────────────────────────────
  function buildBoard() {
    const board = document.getElementById('board');
    board.innerHTML = '';
    tiles = []; rows = [];
    for (let r = 0; r < MAX_ATTEMPTS; r++) {
      const row = document.createElement('div'); row.className = 'wurthle-row';
      const rowTiles = [];
      for (let c = 0; c < 5; c++) {
        const t = document.createElement('div'); t.className = 'wurthle-tile';
        row.appendChild(t); rowTiles.push(t);
      }
      board.appendChild(row); tiles.push(rowTiles); rows.push(row);
    }
  }

  function buildKeyboard() {
    const kb = document.getElementById('keyboard');
    if (kb.children.length) return;
    const KB = [['Q','W','E','R','T','Y','U','I','O','P'],['A','S','D','F','G','H','J','K','L'],['ENTER','Z','X','C','V','B','N','M','BACK']];
    KB.forEach(function(row) {
      const rowEl = document.createElement('div'); rowEl.className = 'kb-row';
      row.forEach(function(k) {
        const btn = document.createElement('button'); btn.className = 'wurthle-key';
        if (k === 'ENTER' || k === 'BACK') { btn.classList.add('wide'); btn.textContent = k === 'ENTER' ? 'Enter' : '⌫'; }
        else { btn.textContent = k; keyEls[k] = btn; }
        btn.addEventListener('click', function() { handleKey(k); });
        rowEl.appendChild(btn);
      });
      kb.appendChild(rowEl);
    });
  }

  function paintTile(tile, letter, res) {
    const c = COLOURS[res];
    tile.textContent = letter;
    tile.style.background = c.bg; tile.style.color = c.fg; tile.style.borderColor = c.bg;
    tile.classList.add('wrapped'); // a wrapped present in December (CSS)
    const priority = { correct: 3, present: 2, absent: 1 };
    if (!keyStates[letter] || priority[res] > priority[keyStates[letter]]) {
      keyStates[letter] = res;
      if (keyEls[letter]) { keyEls[letter].style.background = c.bg; keyEls[letter].style.color = c.fg; }
    }
  }

  function shake(row) { row.classList.remove('shake'); row.offsetHeight; row.classList.add('shake'); }

  let toastTimer;
  function toast(msg, dur) {
    dur = dur || 1600;
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { el.classList.remove('show'); }, dur);
  }

  function handleKey(k) {
    if (gameOver || submitting) return;
    if (k === 'ENTER') return submit();
    if (k === 'BACK') {
      if (currentCol > 0) {
        currentCol--;
        const t = tiles[currentRow][currentCol];
        t.textContent = ''; t.classList.remove('filled');
      }
      return;
    }
    if (/^[A-Z]$/.test(k) && currentCol < 5) {
      const t = tiles[currentRow][currentCol];
      t.textContent = k; t.classList.add('filled');
      t.style.animation = 'none'; t.offsetHeight; t.style.animation = '';
      currentCol++;
    }
  }

  async function submit() {
    if (currentCol < 5) { shake(rows[currentRow]); toast('Not enough letters'); return; }
    const guess = tiles[currentRow].map(function(t) { return t.textContent; }).join('');

    submitting = true;
    let data;
    try {
      data = await api('/guess', 'POST', { guess: guess });
    } catch (err) {
      submitting = false;
      shake(rows[currentRow]);
      toast(err.message || 'Could not submit');
      // Finished or out of attempts elsewhere (another tab or device): show the real board.
      if (/finished|attempts left/i.test(err.message || '')) { try { await loadState(); } catch (e) {} }
      return;
    }

    // This tab was behind (guesses made in another tab or device): redraw from the server.
    if (data.attemptNo !== currentRow + 1) {
      submitting = false;
      try { await loadState(); } catch (e) {}
      if (data.gameOver) showEndPanel(data.won, data.attemptNo, data.pointsEarned, data.balance);
      return;
    }

    const result = data.result;
    const FLIP_MS = 600, STAGGER = 300;
    result.forEach(function(res, i) {
      const tile = tiles[currentRow][i];
      setTimeout(function() {
        tile.classList.add('flipping');
        setTimeout(function() { paintTile(tile, guess[i], res); }, FLIP_MS / 2);
      }, i * STAGGER);
    });

    setTimeout(async function() {
      submitting = false;
      if (data.won) { rows[currentRow].classList.add('bounce'); }
      if (data.gameOver) {
        gameOver = true;
        answer = data.answer;
        await loadState(); // moves currentRow on, so use the server's attempt number
        showEndPanel(data.won, data.attemptNo, data.pointsEarned, data.balance);
      } else {
        currentRow++;
        currentCol = 0;
      }
    }, result.length * STAGGER + FLIP_MS);
  }

  function showEndPanel(won, attempts, pointsEarned, balance) {
    document.getElementById('endpanel').style.display = 'block';
    if (won) {
      const labels = document.body.classList.contains('festive')
        ? ['Ho ho ho!', 'Cracker!', 'Jolly good!', 'Merry and bright!', 'Phew, just in time!']
        : ['Genius!','Impressive!','Splendid!','Great!','Phew!'];
      document.getElementById('endstatus').textContent = labels[attempts - 1] || 'Solved!';
      const doubled = state && state.doublePoints && state.doublePoints.today;
      document.getElementById('endpoints').innerHTML = 'Solved in ' + attempts + '/' + MAX_ATTEMPTS + ' · <strong>+' + pointsEarned + ' pts' + (doubled ? ' (double points!)' : '') + '</strong> · Total: ' + balance + ' pts';
    } else {
      document.getElementById('endstatus').textContent = 'The word was ' + answer;
      document.getElementById('endpoints').textContent = 'Streak reset · come back tomorrow';
    }
    const nb = state && state.badges ? state.badges.next : null;
    document.getElementById('endbadge').innerHTML = nb
      ? nb.needed + ' more ' + (nb.needed === 1 ? 'point' : 'points') + ' to unlock <strong>' + escapeHtml(nb.name) + '</strong> · <a data-goto="badges">See badges</a>'
      : '';
  }

  // ─── Double points banner ─────────────────────────────────────────
  // Live on the day; a teaser for up to 3 days before.
  function renderDoublePoints(s) {
    const dp = s.doublePoints || {};
    const banner = document.getElementById('promo-banner');
    const chip = document.getElementById('points-chip');
    chip.classList.toggle('double', !!dp.today);
    chip.classList.toggle('dark', !dp.today);
    document.getElementById('points-label').textContent = dp.today ? 'Today · 2×' : 'Today';
    banner.classList.remove('show', 'live', 'soon');

    if (dp.today) {
      banner.classList.add('show', 'live');
      document.getElementById('promo-title').textContent = 'Double points today';
      document.getElementById('promo-text').textContent = s.today.gameOver
        ? (s.today.won ? 'Your win today scored double points.' : 'Better luck next time — keep your streak going tomorrow.')
        : 'Solve today’s Würthle to earn twice the usual points.';
      return;
    }
    if (!dp.next) return;
    const daysAway = Math.round((new Date(dp.next + 'T00:00:00Z') - new Date(s.today.date + 'T00:00:00Z')) / 86400000);
    if (daysAway < 1 || daysAway > 3) return;
    const when = daysAway === 1 ? 'tomorrow'
      : 'on ' + new Date(dp.next + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long' });
    const day = new Date(dp.next + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
    banner.classList.add('show', 'soon');
    document.getElementById('promo-title').textContent = 'Double points ' + when;
    document.getElementById('promo-text').textContent = 'Win on ' + day + ' to earn twice the usual points.';
  }

  // ─── Render full state ────────────────────────────────────────────
  function applyState(s) {
    state = s;
    answer = s.today.answer;
    gameOver = s.today.gameOver;

    const initials = (s.user.name || '').split(/\\s+/).filter(Boolean).map(function(p) { return p[0]; }).join('').slice(0,2).toUpperCase();
    document.getElementById('user-avatar').textContent = initials || 'W';
    document.getElementById('user-name').textContent = s.user.name || 'Würthle player';
    document.getElementById('user-email').textContent = 'Customer ' + s.user.customerNumber;

    document.getElementById('balance-val').textContent = s.balance + ' pts';
    document.getElementById('streak-val').textContent = s.stats.streak;
    document.getElementById('points-val').textContent = s.pointsForToday + ' pts';
    renderDoublePoints(s);
    document.getElementById('puzzle-no').textContent = 'Puzzle #' + s.today.puzzleNo;
    // December is festive (server's date, so it starts and stops with the puzzle day).
    const festive = s.today.date.slice(5, 7) === '12';
    document.body.classList.toggle('festive', festive);
    let dateText = new Date(s.today.date + 'T00:00:00').toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'});
    if (festive) {
      const toXmas = 25 - Number(s.today.date.slice(8, 10));
      if (toXmas > 0) dateText += ' · ' + toXmas + (toXmas === 1 ? ' day' : ' days') + ' to Christmas';
      else if (toXmas === 0) dateText += ' · Merry Christmas!';
    }
    document.getElementById('datelabel').textContent = dateText;

    document.getElementById('acc-balance').textContent = s.balance + ' pts';
    document.getElementById('acc-played').textContent = s.stats.played;
    document.getElementById('acc-won').textContent = s.stats.wins;
    document.getElementById('acc-streak').textContent = s.stats.streak;
    document.getElementById('acc-max').textContent = s.stats.maxStreak;

    const toggle = document.getElementById('optin-toggle');
    toggle.classList.toggle('on', !!s.leaderboardOptIn);
    toggle.setAttribute('aria-checked', s.leaderboardOptIn ? 'true' : 'false');

    if (s.mustChangePassword && !pwModal.classList.contains('show')) openPasswordModal(true);

    renderActivity(s.activity);
    renderBadges(s.badges);
    queueCelebrations(s);

    buildBoard();
    buildKeyboard();
    Object.keys(keyStates).forEach(function(k) { delete keyStates[k]; });
    Object.values(keyEls).forEach(function(el) { el.style.background = ''; el.style.color = ''; });

    currentRow = 0; currentCol = 0;
    s.today.attempts.forEach(function(att, i) {
      for (let j = 0; j < 5; j++) {
        paintTile(tiles[i][j], att.guess[j], att.result[j]);
      }
    });
    currentRow = s.today.attempts.length;

    if (gameOver) {
      const last = s.today.attempts[s.today.attempts.length - 1];
      const won = s.today.won;
      if (won && last) {
        const attempts = s.today.attempts.length;
        showEndPanel(true, attempts, findLastPointsEarned(s.activity), s.balance);
      } else {
        showEndPanel(false, MAX_ATTEMPTS, 0, s.balance);
      }
    } else {
      document.getElementById('endpanel').style.display = 'none';
    }
  }

  function findLastPointsEarned(activity) {
    if (!activity || !activity.length) return 0;
    const recent = activity.find(function(a) { return a.amount > 0 && /solved/.test(a.label); });
    return recent ? recent.amount : 0;
  }

  function renderActivity(activity) {
    const el = document.getElementById('activity-list');
    if (!activity || !activity.length) {
      el.innerHTML = '<div class="empty-note">No activity yet — play today\\'s puzzle to start earning.</div>';
      return;
    }
    el.innerHTML = activity.slice(0, 6).map(function(a) {
      const dateStr = new Date(a.created_at + (a.created_at.endsWith('Z') ? '' : 'Z')).toLocaleDateString('en-GB', {day:'numeric', month:'short'});
      return '<div class="activity-row">' +
        '<div><div class="activity-label">' + escapeHtml(a.label) + '</div><div class="activity-date">' + dateStr + '</div></div>' +
        '<div class="activity-amt ' + (a.amount > 0 ? 'plus' : 'minus') + '">' + (a.amount > 0 ? '+' : '') + a.amount + ' pts</div>' +
      '</div>';
    }).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function(c) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  }

  // ─── Leaderboard ──────────────────────────────────────────────────
  // This month by default; past months (final standings) from the month buttons.
  let lbMonth = null;
  async function loadLeaderboard(month) {
    if (month !== undefined) lbMonth = month;
    const container = document.getElementById('lb-content');
    container.innerHTML = '<div class="lb-empty"><div class="lb-empty-title">Loading…</div></div>';
    try {
      const data = await api('/leaderboard' + (lbMonth ? '?month=' + encodeURIComponent(lbMonth) : ''));
      renderLeaderboard(data);
    } catch (err) {
      container.innerHTML = '<div class="lb-empty"><div class="lb-empty-title">Could not load leaderboard</div><div class="lb-empty-sub">' + escapeHtml(err.message) + '</div></div>';
    }
  }

  function renderLeaderboard(data) {
    const container = document.getElementById('lb-content');
    const c = data.campaign || {};
    const final = !!c.final;
    const myPts = data.myPoints !== undefined ? data.myPoints : (state && state.campaign ? state.campaign.points : 0);
    const monthName = c.label || (state && state.campaign && state.campaign.label) || 'This month';

    // Month buttons: this month first, then past months
    const months = data.months || [];
    document.getElementById('lb-months').innerHTML = months.length > 1 ? months.map(function(m) {
      return '<button class="lb-month' + (m.key === c.month ? ' active' : '') + '" data-month="' + m.key + '" aria-pressed="' + (m.key === c.month) + '">' +
        escapeHtml(m.name) + '<small>' + (m.current ? 'live' : 'final') + '</small></button>';
    }).join('') : '';

    const xmas = !final && /-12$/.test(c.month || '');
    document.getElementById('lb-eyebrow').textContent = final ? (c.fullLabel || monthName) + ' · final results' : xmas ? 'Christmas leaderboard' : monthName + ' leaderboard';
    document.getElementById('lb-title').textContent = final ? 'The ' + monthName + ' top three won podium badges.'
      : xmas ? 'Make the nice list: finish in the top three to win a podium badge.' : 'Finish in the top three to win a podium badge.';
    document.getElementById('lb-sub').textContent = final
      ? 'Final standings for ' + monthName + '. Points from ' + monthName + ' still count towards your badges.'
      : xmas ? 'Points you win in December count here. The leaderboard starts fresh on 1 January.'
      : 'Points you win in ' + monthName + ' count here. The leaderboard starts fresh on the 1st of every month.';
    document.getElementById('lb-my-label').textContent = 'Your ' + monthName.slice(0, 3) + ' points';
    document.getElementById('lb-my-points').textContent = myPts;
    document.getElementById('lb-total').textContent = data.totalPlayers || 0;

    // Hero: my rank
    const meInTop = data.top.find(function(r) { return r.isMe; });
    const meRank = data.myRank || (meInTop ? meInTop.rank : (data.me ? data.me.rank : null));
    document.getElementById('lb-my-rank').textContent = meRank ? '#' + meRank : '—';

    // Opt-in prompt (this month only)
    const promptEl = document.getElementById('lb-optin-prompt');
    const needsOptIn = !final && state && !state.leaderboardOptIn && myPts > 0;
    promptEl.style.display = needsOptIn ? 'flex' : 'none';

    if (!data.top.length) {
      container.innerHTML = final
        ? '<div class="lb-empty"><div class="lb-empty-title">No one scored in ' + escapeHtml(monthName) + '</div></div>'
        : '<div class="lb-empty">' +
            '<div class="lb-empty-title">The ' + (xmas ? 'Christmas' : escapeHtml(monthName)) + ' race starts now</div>' +
            '<div class="lb-empty-sub">Solve today’s Würthle to get on the board. The top three at the end of the month win a podium badge.</div>' +
          '</div>';
      return;
    }

    let html = '<div class="lb-list">';
    data.top.forEach(function(r) {
      const topClass = r.rank <= 3 ? ' top-' + r.rank : '';
      const meClass = r.isMe ? ' is-me' : '';
      const nameClass = r.optedIn ? 'lb-name' : 'lb-name anon';
      html += '<div class="lb-row' + topClass + meClass + '">' +
        '<div class="lb-rank">' + r.rank + '</div>' +
        '<div class="' + nameClass + '"><span>' + escapeHtml(r.displayName) + '</span>' +
          (r.isMe ? '<span class="lb-me-chip">You</span>' : '') + badgeStrip(r) +
        '</div>' +
        '<div class="lb-points">' + r.points + '<span class="lb-points-sub"> pts</span></div>' +
      '</div>';
    });
    html += '</div>';

    if (data.me) {
      html += '<div class="lb-pinned">' +
        '<div class="lb-pinned-label">Your position</div>' +
        '<div class="lb-row is-me">' +
          '<div class="lb-rank">#' + data.me.rank + '</div>' +
          '<div class="lb-name"><span>' + escapeHtml(data.me.displayName) + '</span><span class="lb-me-chip">You</span>' + badgeStrip(data.me) + '</div>' +
          '<div class="lb-points">' + data.me.points + '<span class="lb-points-sub"> pts</span></div>' +
        '</div>' +
      '</div>';
    }

    container.innerHTML = html;
  }

  // ─── Badges ───────────────────────────────────────────────────────
  const LOCK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const PLACE_WORD = { 1: '1st', 2: '2nd', 3: '3rd' };
  const TROPHY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#C9A227"/>' +
    '<path d="M8 6h8v3.6a4 4 0 0 1-8 0z" fill="#fff"/>' +
    '<path d="M8 7.2H6.4a1.7 1.7 0 0 0 0 3.4H8.3M16 7.2h1.6a1.7 1.7 0 0 1 0 3.4h-1.9" fill="none" stroke="#fff" stroke-width="1.4"/>' +
    '<rect x="11" y="13.2" width="2" height="2.6" fill="#fff"/><rect x="8.4" y="15.8" width="7.2" height="1.9" rx="0.6" fill="#fff"/></svg>';
  const MILESTONE_INFO = ${JSON.stringify(Object.fromEntries(MILESTONES.map((m) => [m.id, { name: m.name, image: m.image }])))};

  // Small icons after a name on the leaderboard: podium medals, then badges.
  function badgeStrip(r) {
    // Past monthly winners (1st place only) get a gold trophy; hover or tap says which months.
    const wins = (r.podium || []).filter(function(p) { return p.place === 1; });
    const tip = wins.length ? 'Won ' + wins.map(function(p) { return p.label; }).join(' and ') : '';
    const icons = (wins.length ? ['<span class="lb-trophy" role="img" aria-label="' + escapeHtml(tip) + '" title="' + escapeHtml(tip) + '" data-tip="' + escapeHtml(tip) + '">' +
      TROPHY_SVG + (wins.length > 1 ? '<small>×' + wins.length + '</small>' : '') + '</span>'] : []).concat((r.badges || []).map(function(id) {
      const m = MILESTONE_INFO[id];
      return m ? '<img class="lb-badge" src="' + m.image + '" alt="' + escapeHtml(m.name) + '" title="' + escapeHtml(m.name) + '">' : '';
    }));
    return icons.length ? '<span class="lb-badges">' + icons.join('') + '</span>' : '';
  }

  function medalSvg(place) {
    const rim = { 1: '#D9A520', 2: '#A9AEB5', 3: '#B8733A' }[place] || '#A9AEB5';
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M18 2 H28 L36 22 H26 Z" fill="#A30000"/>' +
      '<path d="M46 2 H36 L28 22 H38 Z" fill="#CC0000"/>' +
      '<circle cx="32" cy="41" r="21" fill="' + rim + '"/>' +
      '<circle cx="32" cy="41" r="16" fill="#1A1A1A"/>' +
      '<text x="32" y="47.5" text-anchor="middle" font-family="Wuerth Extra Bold Cond, Arial Narrow, Arial, sans-serif" font-weight="800" font-size="18" fill="#fff">#' + place + '</text>' +
    '</svg>';
  }
  function shortDate(v) { return v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''; }

  function codeBox(m) {
    if (!m.code) return '<div class="bd-pending">Your code is on its way. Check back here soon.</div>';
    return '<div class="bd-code"><code>' + escapeHtml(m.code) + '</code>' +
      '<button class="btn btn-primary bd-copy" data-code="' + escapeHtml(m.code) + '">Copy</button></div>' +
      '<a class="bd-shop" href="https://eshop.wurth.co.uk" target="_blank" rel="noopener">Use it on the Würth eShop</a>';
  }

  function renderBadges(b) {
    const list = document.getElementById('bd-list');
    if (!b) {
      list.innerHTML = '<div class="card"><div class="empty-note">Badges couldn’t load just now. Try again later.</div></div>';
      return;
    }
    document.getElementById('bd-total').textContent = b.total;
    const ends = document.getElementById('bd-progress-ends');
    if (b.next) {
      const span = Math.max(1, b.next.points - b.next.from);
      const pct = Math.max(0, Math.min(100, (b.total - b.next.from) / span * 100));
      document.getElementById('bd-next').textContent = b.next.needed + ' more ' + (b.next.needed === 1 ? 'point' : 'points') + ' to unlock ' + b.next.name;
      document.getElementById('bd-progress-fill').style.width = pct + '%';
      document.getElementById('bd-from').textContent = b.next.from + ' pts';
      document.getElementById('bd-to').textContent = b.next.points + ' pts';
      ends.style.display = '';
    } else {
      document.getElementById('bd-next').textContent = 'You’ve unlocked every badge. Legend.';
      document.getElementById('bd-progress-fill').style.width = '100%';
      ends.style.display = 'none';
    }
    list.innerHTML = b.milestones.map(function(m) {
      return '<div class="bd-card ' + (m.unlocked ? 'unlocked' : 'locked') + '">' +
        '<div class="bd-img"><img src="' + m.image + '" alt="" loading="lazy">' + (m.unlocked ? '' : '<span class="bd-lock">' + LOCK_SVG + '</span>') + '</div>' +
        '<div class="bd-info">' +
          '<div class="bd-name">' + escapeHtml(m.name) + '</div>' +
          '<div class="bd-meta">' + (m.unlocked ? 'Unlocked ' + shortDate(m.unlockedAt) : 'Unlocks at ' + m.points + ' pts') + '</div>' +
          '<div class="bd-reward">' + escapeHtml(m.reward) + '</div>' +
          (m.unlocked ? codeBox(m) : '') +
        '</div>' +
      '</div>';
    }).join('');
    document.getElementById('bd-podium').innerHTML = b.podium.length
      ? b.podium.map(function(p) {
          return '<div class="podium-row"><div class="podium-medal">' + medalSvg(p.place) + '</div>' +
            '<div><div class="podium-title">' + PLACE_WORD[p.place] + ' · ' + escapeHtml(p.label) + '</div>' +
            '<div class="podium-sub">' + p.points + ' points that month</div></div></div>';
        }).join('')
      : '<div class="bd-note">Finish a month in the top three of the leaderboard to earn a podium badge. The ' + escapeHtml(b.month.label) + ' leaderboard is live now.</div>';
  }

  // Unlock celebrations: one at a time, then tell the server they've been seen.
  let celebrateQueue = [];
  let celebrating = false;
  const seenNow = { badges: [], podium: [] };
  const celebrated = {}; // shown or queued on this visit
  function queueCelebrations(s) {
    const b = s.badges;
    if (!b || s.mustChangePassword) return;
    // Anything new joins the end of the queue, even if a pop-up is already showing.
    const fresh = b.milestones.filter(function(m) { return m.isNew && !celebrated['b:' + m.id]; }).map(function(m) { return { badge: m }; })
      .concat(b.podium.filter(function(p) { return p.isNew && !celebrated['p:' + p.month]; }).map(function(p) { return { podium: p }; }));
    fresh.forEach(function(it) { celebrated[it.badge ? 'b:' + it.badge.id : 'p:' + it.podium.month] = true; });
    if (!fresh.length) return;
    celebrateQueue = celebrateQueue.concat(fresh);
    if (!celebrating) { celebrating = true; setTimeout(nextCelebration, 900); }
  }
  function nextCelebration() {
    const item = celebrateQueue.shift();
    if (!item) {
      celebrating = false;
      if (seenNow.badges.length || seenNow.podium.length) {
        const body = { badges: seenNow.badges.splice(0), podium: seenNow.podium.splice(0) };
        api('/badges/seen', 'POST', body).catch(function() {});
        if (state && state.badges) {
          state.badges.milestones.forEach(function(m) { if (body.badges.indexOf(m.id) >= 0) m.isNew = false; });
          state.badges.podium.forEach(function(p) { if (body.podium.indexOf(p.month) >= 0) p.isNew = false; });
        }
      }
      return;
    }
    if (item.badge) {
      const m = item.badge;
      document.getElementById('bm-title').textContent = 'Badge unlocked';
      document.getElementById('bm-img').innerHTML = '<img src="' + m.image + '" alt="">';
      document.getElementById('bm-name').textContent = m.name;
      document.getElementById('bm-text').innerHTML = 'You’ve reached ' + m.points + ' points.<br><strong>' + escapeHtml(m.reward) + '</strong>';
      document.getElementById('bm-code').innerHTML = codeBox(m);
      seenNow.badges.push(m.id);
    } else {
      const p = item.podium;
      document.getElementById('bm-title').textContent = 'Podium badge';
      document.getElementById('bm-img').innerHTML = medalSvg(p.place);
      document.getElementById('bm-name').textContent = PLACE_WORD[p.place] + ' in ' + p.label;
      document.getElementById('bm-text').textContent = 'You finished ' + PLACE_WORD[p.place] + ' on the ' + p.label + ' leaderboard with ' + p.points + ' points.';
      document.getElementById('bm-code').innerHTML = '';
      seenNow.podium.push(p.month);
    }
    openOverlay(badgeModal);
  }

  document.addEventListener('click', async function(e) {
    if (!e.target.closest) return;
    const trophy = e.target.closest('.lb-trophy');
    if (trophy) { toast(trophy.dataset.tip, 2200); return; } // phones have no hover
    const copy = e.target.closest('.bd-copy');
    if (copy) {
      try { await navigator.clipboard.writeText(copy.dataset.code); toast('Code copied', 1500); }
      catch (err) { toast('Press and hold the code to copy it', 2200); }
      return;
    }
    const go = e.target.closest('[data-goto]');
    if (go) {
      e.preventDefault();
      document.querySelector('[data-tab="' + go.dataset.goto + '"]').click();
      window.scrollTo(0, 0);
    }
  });

  // Opt-in toggle (Account tab + leaderboard prompt)
  async function setOptIn(optIn) {
    try {
      const data = await api('/opt-in', 'POST', { optIn: !!optIn });
      if (state) state.leaderboardOptIn = data.leaderboardOptIn;
      const toggle = document.getElementById('optin-toggle');
      toggle.classList.toggle('on', data.leaderboardOptIn);
      toggle.setAttribute('aria-checked', data.leaderboardOptIn ? 'true' : 'false');
      toast(data.leaderboardOptIn ? 'You\\'re on the leaderboard' : 'Removed from leaderboard', 1800);
      await loadLeaderboard();
    } catch (err) {
      toast(err.message || 'Could not update');
    }
  }

  document.getElementById('optin-toggle').addEventListener('click', function() {
    const next = !this.classList.contains('on');
    setOptIn(next);
  });
  document.getElementById('optin-toggle').addEventListener('keydown', function(e) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.click(); }
  });
  document.getElementById('lb-optin-cta').addEventListener('click', function() { setOptIn(true); });

  // ─── Tabs ─────────────────────────────────────────────────────────
  document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.getElementById('tab-' + tab).classList.add('active');
      if (tab === 'leaderboard') loadLeaderboard();
    });
  });
  document.getElementById('lb-months').addEventListener('click', function(e) {
    const b = e.target.closest('.lb-month');
    if (b) loadLeaderboard(b.dataset.month);
  });
  document.getElementById('gotoleaderboardbtn').addEventListener('click', function() {
    document.querySelector('[data-tab="leaderboard"]').click();
  });

  // ─── Overlays ─────────────────────────────────────────────────────
  const dimmer = document.getElementById('dimmer');
  const helpModal = document.getElementById('helpmodal');
  const statsModal = document.getElementById('statsmodal');
  const pwModal = document.getElementById('pwmodal');
  const badgeModal = document.getElementById('badgemodal');
  const panels = [helpModal, statsModal, pwModal, badgeModal];
  let pwForced = false;
  function openOverlay(panel) { panels.forEach(function(p) { p.classList.remove('show'); }); panel.classList.add('show'); dimmer.classList.add('show'); }
  function closeOverlay() {
    if (pwForced && pwModal.classList.contains('show')) return;
    const wasBadge = badgeModal.classList.contains('show');
    panels.forEach(function(p) { p.classList.remove('show'); });
    dimmer.classList.remove('show');
    if (wasBadge) setTimeout(nextCelebration, 250);
  }
  document.getElementById('closebadgebtn').addEventListener('click', closeOverlay);
  document.getElementById('bm-see').addEventListener('click', function() {
    closeOverlay();
    document.querySelector('[data-tab="badges"]').click();
    window.scrollTo(0, 0);
  });

  function openPasswordModal(forced) {
    pwForced = !!forced;
    document.getElementById('pw-title').textContent = forced ? 'Choose a new password' : 'Change password';
    document.getElementById('pw-intro').textContent = forced ? 'You signed in with a temporary password. Choose your own to keep playing.' : '';
    document.getElementById('pw-current').style.display = forced ? 'none' : '';
    document.getElementById('closepwbtn').style.display = forced ? 'none' : '';
    ['pw-current', 'pw-new', 'pw-new2'].forEach(function(id) { document.getElementById(id).value = ''; });
    document.getElementById('pw-error').textContent = '';
    openOverlay(pwModal);
    document.getElementById(forced ? 'pw-new' : 'pw-current').focus();
  }
  document.getElementById('change-pw-btn').addEventListener('click', function() { openPasswordModal(false); });
  document.getElementById('closepwbtn').addEventListener('click', closeOverlay);

  document.getElementById('pw-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const current = document.getElementById('pw-current').value;
    const next = document.getElementById('pw-new').value;
    const next2 = document.getElementById('pw-new2').value;
    const errEl = document.getElementById('pw-error');
    const btn = document.getElementById('pw-submit');
    errEl.textContent = '';
    if (!pwForced && !current) { errEl.textContent = 'Enter your current password.'; return; }
    if (next.length < 8) { errEl.textContent = 'Password must be at least 8 characters.'; return; }
    if (next !== next2) { errEl.textContent = 'Passwords don\\'t match.'; return; }
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      await api('/change-password', 'POST', { currentPassword: current, newPassword: next });
      pwForced = false;
      if (state) state.mustChangePassword = false;
      closeOverlay();
      ['pw-current', 'pw-new', 'pw-new2'].forEach(function(id) { document.getElementById(id).value = ''; });
      toast('Password updated', 1800);
    } catch (err) {
      errEl.textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = 'Save new password';
    }
  });
  document.getElementById('helpbtn').addEventListener('click', function() { openOverlay(helpModal); });
  document.getElementById('closehelpbtn').addEventListener('click', closeOverlay);
  document.getElementById('statsbtn').addEventListener('click', function() { renderStats(); openOverlay(statsModal); });
  document.getElementById('closestatsbtn').addEventListener('click', closeOverlay);
  dimmer.addEventListener('click', closeOverlay);

  function renderStats() {
    if (!state) return;
    const s = state.stats;
    document.getElementById('s-played').textContent = s.played;
    document.getElementById('s-winpct').textContent = s.played ? Math.round(s.wins / s.played * 100) : 0;
    document.getElementById('s-streak').textContent = s.streak;
    document.getElementById('s-max').textContent = s.maxStreak;
    const dist = document.getElementById('distribution');
    dist.innerHTML = '';
    const max = Math.max(1, Math.max.apply(null, s.distribution));
    const latestAttempts = state.today.won ? state.today.attempts.length : null;
    s.distribution.forEach(function(n, i) {
      const row = document.createElement('div'); row.className = 'dist-row';
      const isLatest = latestAttempts === i + 1;
      row.innerHTML = '<div class="dist-idx">' + (i+1) + '</div><div class="dist-bar' + (isLatest ? ' highlight' : '') + '" style="width: ' + Math.max(8, n / max * 100) + '%;">' + n + '</div>';
      dist.appendChild(row);
    });
  }

  // ─── Share ────────────────────────────────────────────────────────
  document.getElementById('sharebtn').addEventListener('click', async function() {
    if (!state || !state.today.gameOver) return;
    const emoji = { correct: '🟩', present: '🟦', absent: '🟥' };
    const lines = state.today.attempts.map(function(a) {
      return a.result.map(function(s) { return emoji[s]; }).join('');
    }).join('\\n');
    const won = state.today.won;
    const text = 'Würthle #' + state.today.puzzleNo + ' ' + (won ? state.today.attempts.length + '/' + MAX_ATTEMPTS : 'X/' + MAX_ATTEMPTS) + (document.body.classList.contains('festive') ? ' 🎄' : '') + '\\n\\n' + lines + '\\n\\nPlay daily at wurth.co.uk/wurthle';
    try {
      if (navigator.share) { await navigator.share({ text: text }); }
      else { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
    } catch (e) { toast('Could not share'); }
  });

  // ─── Keyboard input ───────────────────────────────────────────────
  document.addEventListener('keydown', function(e) {
    if (!document.getElementById('tab-game').classList.contains('active')) return;
    if (!document.getElementById('app-shell').classList.contains('show')) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea')) return;
    if (pwModal.classList.contains('show')) return;
    if (e.key === 'Escape') { closeOverlay(); return; }
    // No typing into the board behind a pop-up (badge unlocked, help, stats).
    if (panels.some(function(p) { return p.classList.contains('show'); })) return;
    if (e.key === 'Enter') handleKey('ENTER');
    else if (e.key === 'Backspace') handleKey('BACK');
    else if (/^[a-zA-Z]$/.test(e.key) && e.key.length === 1) handleKey(e.key.toUpperCase());
  });

  // ─── Boot ─────────────────────────────────────────────────────────
  async function loadState() {
    const data = await api('/state');
    applyState(data);
  }

  async function boot() {
    showApp();
    buildBoard();
    buildKeyboard();
    try {
      await loadState();
    } catch (err) {
      if (err.status === 401) {
        storeRemove(TOKEN_KEY);
        token = null;
        showLogin();
      } else {
        toast('Could not load: ' + err.message, 2500);
      }
    }
  }

  if (token) boot();
  else showLogin();
})();
</script>

</body>
</html>`;
}

module.exports = { getWurthleHTML };
