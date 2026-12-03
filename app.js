/*
  Name:       Noah Xu
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    Starts the Chess Club Finder server: sessions, routes, the home
              page and the error page.
*/
require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');

const { pool, getUser, getClubs } = require('./db');
const { loadCurrentUser, showFlash } = require('./helpers');
const { upcomingNear } = require('./queries/meetups');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 },  // 8 hours
}));

app.use(loadCurrentUser);
app.use(showFlash);

// ---------- Home page ----------

// The five closest players within 25 miles.
async function nearbyPlayers(me) {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.first_name, u.last_name, z.city,
            ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles,
            MAX(ca.rating) AS best_rating
       FROM Users u
       JOIN ZipCodes z            ON z.zip = u.zip
       LEFT JOIN ChessAccounts ca ON ca.user_id = u.user_id
      WHERE u.user_id <> ?
      GROUP BY u.user_id, u.first_name, u.last_name, z.city, z.longitude, z.latitude
     HAVING distance_miles <= 25
      ORDER BY distance_miles
      LIMIT 5`,
    [me.longitude, me.latitude, me.user_id]
  );
  return rows.map((r) => ({ ...r, distance_miles: Number(r.distance_miles) }));
}

// The next few meetups anywhere, with their type and spots left, for the
// landing page that logged-out visitors see.
async function comingUp(limit = 3) {
  const [rows] = await pool.query(
    `SELECT e.event_id, e.title, e.starts_at, e.event_type, v.name AS venue_name, z.city,
            t.time_control, cm.skill_level,
            e.capacity - COUNT(r.user_id) AS spots_left
       FROM Events e
       JOIN Venues v              ON v.venue_id = e.venue_id
       JOIN ZipCodes z            ON z.zip = v.zip
       LEFT JOIN Tournaments t    ON t.event_id = e.event_id
       LEFT JOIN CasualMeetups cm ON cm.event_id = e.event_id
       LEFT JOIN RSVPs r          ON r.event_id = e.event_id AND r.status = 'going'
      WHERE e.starts_at > NOW()
      GROUP BY e.event_id, e.title, e.starts_at, e.event_type, e.capacity, v.name, z.city,
               t.time_control, cm.skill_level
      ORDER BY e.starts_at, e.event_id
      LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({ ...r, spots_left: Number(r.spots_left) }));
}

app.get('/', async (req, res, next) => {
  try {
    const me = req.session.userId ? await getUser(req.session.userId) : null;
    if (!me) {
      req.session.userId = null;           // user was deleted from the database
      res.locals.currentUser = null;
      return res.render('home', { me: null, comingUp: await comingUp() });
    }

    const [clubs, players, meetups] = await Promise.all([getClubs(me.user_id), nearbyPlayers(me), upcomingNear(me)]);
    res.render('home', { me, clubs, players, meetups });
  } catch (err) { next(err); }
});

// ---------- Routes ----------
app.use('/', require('./routes/auth'));
app.use('/profile', require('./routes/profile'));
app.use('/players', require('./routes/players'));
app.use('/clubs', require('./routes/clubs'));
app.use('/invitations', require('./routes/invitations'));
app.use('/my', require('./routes/my'));
app.use('/meetups', require('./routes/meetups'));
app.use('/venues', require('./routes/venues'));

// ---------- Errors ----------
app.use((req, res) => {
  res.status(404).render('error', {
    heading: 'Page not found',
    text: "We couldn't find that page. The link may be wrong, or the page may have been deleted.",
  });
});

app.use((err, req, res, next) => {  // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(500).render('error', {
    heading: 'Something went wrong',
    text: "Sorry, we couldn't finish that request. Please try again.",
  });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`));
