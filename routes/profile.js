/*
  Name:       Noah [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    The logged-in user's profile: view and edit details, change
              password, link chess accounts, and delete the account.
*/
const express = require('express');
const bcrypt = require('bcryptjs');

const { pool, getUser, getAccounts, getClubs } = require('../db');
const h = require('../helpers');

const router = express.Router();
router.use(h.requireLogin);

// The logged-in user, or null (and a redirect) if they no longer exist.
async function loadMe(req, res) {
  const me = await getUser(req.session.userId);
  if (!me) {
    req.session.userId = null;
    res.redirect('/login');
  }
  return me;
}

// The edit page has four forms. Each gets its own errors so a mistake in
// one form only shows beside that form.
async function renderEdit(res, me, status = 200, extra = {}) {
  const accounts = await getAccounts(me.user_id);
  const linked = accounts.map((a) => a.platform);
  res.status(status).render('profile/edit', {
    me,
    accounts,
    platforms: h.PLATFORMS,
    available: Object.keys(h.PLATFORMS).filter((p) => !linked.includes(p)),
    ratingMin: h.RATING_MIN,
    ratingMax: h.RATING_MAX,
    errors: { details: {}, password: {}, account: {}, delete: {}, ...extra.errors },
    values: {
      details: { first_name: me.first_name, last_name: me.last_name, email: me.email, zip: me.zip },
      account: {},
      ...extra.values,
    },
  });
}

// One of my own chess accounts by id. Checking user_id stops people from
// editing someone else's account by changing the number in the URL.
async function findMyAccount(req) {
  const id = h.toId(req.params.id);
  if (!id) return null;
  const [rows] = await pool.execute(
    'SELECT account_id, platform, handle, rating FROM ChessAccounts WHERE account_id = ? AND user_id = ?',
    [id, req.session.userId]
  );
  return rows[0] || null;
}

function renderAccountEdit(res, account, values, errors, status = 200) {
  res.status(status).render('profile/account-edit', {
    account,
    platform: h.PLATFORMS[account.platform],
    ratingMin: h.RATING_MIN,
    ratingMax: h.RATING_MAX,
    values,
    errors,
  });
}

// ---------- View profile ----------

router.get('/', async (req, res, next) => {
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    const [accounts, clubs] = await Promise.all([getAccounts(me.user_id), getClubs(me.user_id)]);
    res.render('profile/show', { me, accounts, clubs });
  } catch (err) { next(err); }
});

router.get('/edit', async (req, res, next) => {
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    await renderEdit(res, me);
  } catch (err) { next(err); }
});

// ---------- Update details ----------

router.post('/edit', async (req, res, next) => {
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    const values = h.clean(req.body, ['first_name', 'last_name', 'email', 'zip']);
    const errors = h.onlyErrors({
      first_name: h.checkName(values.first_name, 'First name'),
      last_name: h.checkName(values.last_name, 'Last name'),
      email: h.checkEmail(values.email),
      zip: h.checkZip(values.zip),
    });
    if (!errors.zip) {
      const [z] = await pool.execute('SELECT zip FROM ZipCodes WHERE zip = ?', [values.zip]);
      if (z.length === 0) errors.zip = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";
    }
    if (Object.keys(errors).length) {
      return renderEdit(res, me, 400, { errors: { details: errors }, values: { details: values } });
    }

    try {
      await pool.execute(
        'UPDATE Users SET first_name = ?, last_name = ?, email = ?, zip = ? WHERE user_id = ?',
        [values.first_name, values.last_name, values.email.toLowerCase(), values.zip, me.user_id]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return renderEdit(res, me, 400, {
          errors: { details: { email: 'Another account already uses that email.' } },
          values: { details: values },
        });
      }
      throw err;
    }

    req.session.firstName = values.first_name;
    h.setFlash(req, 'success', 'Your profile was updated.');
    res.redirect('/profile');
  } catch (err) { next(err); }
});

// ---------- Change password ----------

router.post('/password', async (req, res, next) => {
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    const current = h.str(req.body.current_password);
    const pw = h.str(req.body.new_password);
    const pw2 = h.str(req.body.confirm_password);

    const errors = h.onlyErrors({
      current_password: current ? null : 'Enter your current password.',
      new_password: h.checkPassword(pw),
      confirm_password: h.checkConfirm(pw2, pw),
    });
    if (!errors.current_password) {
      const [[row]] = await pool.execute('SELECT password_hash FROM Users WHERE user_id = ?', [me.user_id]);
      if (!(await bcrypt.compare(current, row.password_hash))) errors.current_password = 'Your current password is not right.';
    }
    if (!errors.new_password && pw === current) errors.new_password = 'Choose a password different from your current one.';
    if (Object.keys(errors).length) {
      return renderEdit(res, me, 400, { errors: { password: errors } });
    }

    const hash = await bcrypt.hash(pw, 10);
    await pool.execute('UPDATE Users SET password_hash = ? WHERE user_id = ?', [hash, me.user_id]);
    h.setFlash(req, 'success', 'Your password was changed.');
    res.redirect('/profile/edit');
  } catch (err) { next(err); }
});

// ---------- Chess accounts ----------

router.post('/accounts', async (req, res, next) => {
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    const values = h.clean(req.body, ['platform', 'handle', 'rating']);
    const errors = h.onlyErrors({
      platform: h.checkPlatform(values.platform),
      handle: h.checkHandle(values.handle, values.platform),
      rating: h.checkRating(values.rating),
    });
    if (Object.keys(errors).length) {
      return renderEdit(res, me, 400, { errors: { account: errors }, values: { account: values } });
    }

    const label = h.PLATFORMS[values.platform].label;
    try {
      await pool.execute(
        'INSERT INTO ChessAccounts (user_id, platform, handle, rating) VALUES (?, ?, ?, ?)',
        [me.user_id, values.platform, values.handle, values.rating === '' ? null : Number(values.rating)]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {   // one account per platform
        return renderEdit(res, me, 400, {
          errors: { account: { platform: `You already linked a ${label} account. Edit that one instead.` } },
          values: { account: values },
        });
      }
      throw err;
    }

    h.setFlash(req, 'success', `${label} account linked.`);
    res.redirect('/profile/edit');
  } catch (err) { next(err); }
});

router.get('/accounts/:id/edit', async (req, res, next) => {
  try {
    const account = await findMyAccount(req);
    if (!account) return next();
    const values = { handle: account.handle, rating: account.rating === null ? '' : String(account.rating) };
    renderAccountEdit(res, account, values, {});
  } catch (err) { next(err); }
});

router.post('/accounts/:id', async (req, res, next) => {
  try {
    const account = await findMyAccount(req);
    if (!account) return next();
    const values = h.clean(req.body, ['handle', 'rating']);
    const errors = h.onlyErrors({
      handle: h.checkHandle(values.handle, account.platform),
      rating: h.checkRating(values.rating),
    });
    if (Object.keys(errors).length) {
      return renderAccountEdit(res, account, values, errors, 400);
    }

    await pool.execute(
      'UPDATE ChessAccounts SET handle = ?, rating = ? WHERE account_id = ? AND user_id = ?',
      [values.handle, values.rating === '' ? null : Number(values.rating), account.account_id, req.session.userId]
    );
    h.setFlash(req, 'success', `${h.PLATFORMS[account.platform].label} account updated.`);
    res.redirect('/profile/edit');
  } catch (err) { next(err); }
});

router.post('/accounts/:id/delete', async (req, res, next) => {
  try {
    const account = await findMyAccount(req);
    if (!account) return next();
    await pool.execute('DELETE FROM ChessAccounts WHERE account_id = ? AND user_id = ?',
      [account.account_id, req.session.userId]);
    h.setFlash(req, 'info', `${h.PLATFORMS[account.platform].label} account removed.`);
    res.redirect('/profile/edit');
  } catch (err) { next(err); }
});

// ---------- Delete account ----------
// Blocked if the user is the only organizer of a club that has other members.
// Clubs where they're the only member are deleted too. Chess accounts and
// memberships go automatically through ON DELETE CASCADE.

router.post('/delete', async (req, res, next) => {
  let conn;
  try {
    const me = await loadMe(req, res);
    if (!me) return;
    const pw = h.str(req.body.password);
    if (req.body.confirm !== 'yes') {
      return renderEdit(res, me, 400, { errors: { delete: { confirm: 'Tick the box to confirm you want to delete your account.' } } });
    }
    if (!pw) {
      return renderEdit(res, me, 400, { errors: { delete: { password: 'Enter your password to delete your account.' } } });
    }
    const [[row]] = await pool.execute('SELECT password_hash FROM Users WHERE user_id = ?', [me.user_id]);
    if (!(await bcrypt.compare(pw, row.password_hash))) {
      return renderEdit(res, me, 400, { errors: { delete: { password: 'That password is not right.' } } });
    }

    // Clubs where I'm the only organizer, with their member counts
    const [soleClubs] = await pool.execute(
      `SELECT c.club_id, c.name, COUNT(*) AS members
         FROM ClubMembers mine
         JOIN Clubs c       ON c.club_id = mine.club_id
         JOIN ClubMembers m ON m.club_id = c.club_id
        WHERE mine.user_id = ? AND mine.role = 'organizer'
        GROUP BY c.club_id, c.name
       HAVING SUM(m.role = 'organizer') = 1`,
      [me.user_id]
    );
    const blocking = soleClubs.filter((c) => c.members > 1);
    if (blocking.length) {
      const names = blocking.map((c) => c.name).join(', ');
      return renderEdit(res, me, 400, {
        errors: {
          delete: {
            _form: `You're the only organizer of ${names}. Promote another member to organizer, `
              + 'or delete the club, before deleting your account.',
          },
        },
      });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();
    const emptyClubs = soleClubs.map((c) => c.club_id);
    if (emptyClubs.length) {
      await conn.query('DELETE FROM Clubs WHERE club_id IN (?)', [emptyClubs]);
    }
    await conn.execute('DELETE FROM Users WHERE user_id = ?', [me.user_id]);
    await conn.commit();

    req.session.regenerate((err) => {
      if (err) return next(err);
      h.setFlash(req, 'info', 'Your account and everything linked to it has been deleted.');
      res.redirect('/');
    });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
