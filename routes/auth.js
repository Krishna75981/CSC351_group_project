/*
  Name:       Noah [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Register, log in and log out.
*/
const express = require('express');
const bcrypt = require('bcryptjs');

const { pool } = require('../db');
const h = require('../helpers');

const router = express.Router();

// Starts a new session for the user and returns where to send them next.
function logIn(req, user) {
  const returnTo = req.session.returnTo;
  return new Promise((resolve, reject) => {
    // New session id on login so an old one can't be reused
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = user.user_id;
      req.session.firstName = user.first_name;
      const local = typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//');
      resolve(local ? returnTo : '/');
    });
  });
}

// ---------- Register ----------

router.get('/register', h.requireLogout, (req, res) => {
  res.render('auth/register', { values: {}, errors: {} });
});

router.post('/register', h.requireLogout, async (req, res, next) => {
  const values = h.clean(req.body, ['first_name', 'last_name', 'email', 'zip']);
  const pw = h.str(req.body.password);
  const pw2 = h.str(req.body.confirm_password);

  const errors = h.onlyErrors({
    first_name: h.checkName(values.first_name, 'First name'),
    last_name: h.checkName(values.last_name, 'Last name'),
    email: h.checkEmail(values.email),
    zip: h.checkZip(values.zip),
    password: h.checkPassword(pw),
    confirm_password: h.checkConfirm(pw2, pw),
  });

  try {
    if (!errors.zip) {
      const [zipRows] = await pool.execute('SELECT zip FROM ZipCodes WHERE zip = ?', [values.zip]);
      if (zipRows.length === 0) errors.zip = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";
    }
    if (Object.keys(errors).length) {
      return res.status(400).render('auth/register', { values, errors });
    }

    const hash = await bcrypt.hash(pw, 10);
    let result;
    try {
      [result] = await pool.execute(
        `INSERT INTO Users (first_name, last_name, email, password_hash, zip)
         VALUES (?, ?, ?, ?, ?)`,
        [values.first_name, values.last_name, values.email.toLowerCase(), hash, values.zip]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        errors.email = 'That email is already registered. Try logging in instead.';
        return res.status(400).render('auth/register', { values, errors });
      }
      throw err;
    }

    const goTo = await logIn(req, { user_id: result.insertId, first_name: values.first_name });
    h.setFlash(req, 'success', `Welcome, ${values.first_name}! Link your chess accounts so other players can find you.`);
    res.redirect(goTo === '/' ? '/profile/edit' : goTo);
  } catch (err) { next(err); }
});

// ---------- Log in ----------

router.get('/login', h.requireLogout, (req, res) => {
  res.render('auth/login', { values: {}, errors: {} });
});

router.post('/login', h.requireLogout, async (req, res, next) => {
  const values = h.clean(req.body, ['email']);
  const pw = h.str(req.body.password);

  const errors = h.onlyErrors({
    email: values.email ? null : 'Email is required.',
    password: pw ? null : 'Password is required.',
  });
  if (Object.keys(errors).length) {
    return res.status(400).render('auth/login', { values, errors });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT user_id, first_name, password_hash FROM Users WHERE email = ?',
      [values.email.toLowerCase()]
    );
    const user = rows[0];
    const ok = user ? await bcrypt.compare(pw, user.password_hash) : false;

    // Same message either way so it doesn't reveal which emails are registered
    if (!ok) {
      return res.status(401).render('auth/login', {
        values,
        errors: { _form: 'That email and password combination is not right.' },
      });
    }

    const goTo = await logIn(req, user);
    h.setFlash(req, 'success', `Welcome back, ${user.first_name}.`);
    res.redirect(goTo);
  } catch (err) { next(err); }
});

// ---------- Log out ----------

router.post('/logout', (req, res, next) => {
  req.session.regenerate((err) => {
    if (err) return next(err);
    h.setFlash(req, 'info', 'You have been logged out.');
    res.redirect('/');
  });
});

module.exports = router;
