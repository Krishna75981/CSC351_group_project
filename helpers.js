/*
  Name:       Noah [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Login checks, flash messages and form validation used by the routes.
*/

// ---------- Login ----------

// Sets currentUser and currentPath for the header on every page.
function loadCurrentUser(req, res, next) {
  const s = req.session;
  res.locals.currentUser = s.userId ? { id: s.userId, firstName: s.firstName } : null;
  res.locals.currentPath = req.path;
  next();
}

// Sends logged-out users to the login page, then back here afterwards.
function requireLogin(req, res, next) {
  if (req.session.userId) return next();
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  setFlash(req, 'info', 'Please log in to continue.');
  res.redirect('/login');
}

// For /login and /register: already logged in, go home.
function requireLogout(req, res, next) {
  if (req.session.userId) return res.redirect('/');
  next();
}

// ---------- Flash messages ----------

// A banner shown once on the next page, e.g. after a redirect.
function setFlash(req, type, text) {
  req.session.flash = { type, text };
}

function showFlash(req, res, next) {
  res.locals.message = req.session.flash || null;
  delete req.session.flash;
  next();
}

// ---------- Validation ----------
// Each check returns an error message, or null if the value is fine.

const PLATFORMS = {
  'chess.com': {
    label: 'Chess.com',
    handleLabel: 'Username',
    pattern: /^[A-Za-z0-9_\-]{3,25}$/,
    rule: 'Chess.com usernames are 3 to 25 letters, digits, underscores or hyphens.',
    url: (h) => `https://www.chess.com/member/${encodeURIComponent(h)}`,
  },
  Lichess: {
    label: 'Lichess',
    handleLabel: 'Username',
    pattern: /^[A-Za-z0-9_\-]{2,20}$/,
    rule: 'Lichess usernames are 2 to 20 letters, digits, underscores or hyphens.',
    url: (h) => `https://lichess.org/@/${encodeURIComponent(h)}`,
  },
  USCF: {
    label: 'US Chess (USCF)',
    handleLabel: 'USCF ID',
    pattern: /^\d{8}$/,
    rule: 'A USCF ID is exactly 8 digits.',
    url: (h) => `https://www.uschess.org/msa/MbrDtlMain.php?${encodeURIComponent(h)}`,
  },
  FIDE: {
    label: 'FIDE',
    handleLabel: 'FIDE ID',
    pattern: /^\d{4,10}$/,
    rule: 'A FIDE ID is 4 to 10 digits.',
    url: (h) => `https://ratings.fide.com/profile/${encodeURIComponent(h)}`,
  },
};

const RATING_MIN = 100;
const RATING_MAX = 3500;

// A form value as a string ('' if missing). Used for passwords, which aren't trimmed.
function str(value) {
  return typeof value === 'string' ? value : '';
}

// Trimmed copies of the given form fields ('' if missing).
function clean(body, fields) {
  const out = {};
  for (const f of fields) out[f] = typeof body[f] === 'string' ? body[f].trim() : '';
  return out;
}

function checkName(value, label) {
  if (!value) return `${label} is required.`;
  if (value.length > 50) return `${label} can be up to 50 characters.`;
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(value)) return `${label} can only contain letters, spaces, hyphens and apostrophes.`;
  return null;
}

function checkEmail(value) {
  if (!value) return 'Email is required.';
  if (value.length > 100) return 'Email can be up to 100 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return 'Enter a valid email address, like name@example.com.';
  return null;
}

function checkPassword(value) {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 72) return 'Password can be up to 72 characters.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Password must contain at least one letter and one number.';
  return null;
}

function checkConfirm(value, original) {
  if (!value) return 'Please type your password again.';
  if (value !== original) return 'Passwords do not match.';
  return null;
}

function checkZip(value) {
  if (!value) return 'ZIP code is required.';
  if (!/^\d{5}$/.test(value)) return 'Enter a 5-digit ZIP code.';
  return null;
}

function checkPlatform(value) {
  if (!value) return 'Choose a platform.';
  if (!PLATFORMS[value]) return 'Choose one of the listed platforms.';
  return null;
}

function checkHandle(value, platform) {
  const p = PLATFORMS[platform];
  if (!value) return `${p ? p.handleLabel : 'Username or ID'} is required.`;
  if (p && !p.pattern.test(value)) return p.rule;
  return null;
}

// Blank is allowed and means unrated.
function checkRating(value) {
  if (value === '') return null;
  if (!/^\d+$/.test(value)) return 'Rating must be a whole number.';
  const n = Number(value);
  if (n < RATING_MIN || n > RATING_MAX) return `Rating must be between ${RATING_MIN} and ${RATING_MAX}.`;
  return null;
}

// Drops the checks that passed, so an empty object means no errors.
function onlyErrors(errors) {
  for (const k of Object.keys(errors)) if (!errors[k]) delete errors[k];
  return errors;
}

// "5" -> 5; anything else -> null
function toId(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0 ? Number(value) : null;
}

module.exports = {
  loadCurrentUser, requireLogin, requireLogout, setFlash, showFlash,
  PLATFORMS, RATING_MIN, RATING_MAX,
  str, clean, checkName, checkEmail, checkPassword, checkConfirm, checkZip,
  checkPlatform, checkHandle, checkRating, onlyErrors, toId,
};
