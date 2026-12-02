/*
  Name:       Jackson [last name]
  Course:     CSC351 Database Management
  Date:       2026-12-01
  Assignment: Semester project
  Purpose:    "My" pages for the logged-in user. /my/clubs lists the clubs
              they belong to. /my/meetups (added by Krishna) lists the
              meetups they host and the ones they have answered Going or
              Maybe to.
*/
const express = require('express');

const { pool, getClubs } = require('../db');
const h = require('../helpers');

const router = express.Router();
router.use(h.requireLogin);

router.get('/clubs', async (req, res, next) => {
  try {
    const clubs = await getClubs(req.session.userId);
    res.render('my/clubs', { clubs });
  } catch (err) { next(err); }
});

// ---------- My meetups (Krishna) ----------
// Meetups I host, and meetups I said Going or Maybe to. One query gets both:
// the LEFT JOIN to RSVPs is limited to my own answers, so a meetup I host but
// never answered still appears (my_status is NULL for those).
router.get('/meetups', async (req, res, next) => {
  try {
    const userId = req.session.userId;
    const [rows] = await pool.execute(
      `SELECT e.event_id, e.title, e.starts_at, e.capacity, e.event_type,
              e.starts_at <= NOW() AS is_past,
              e.host_id = ? AS is_host,
              v.name AS venue_name, z.city, z.state,
              r.status AS my_status,
              (SELECT COUNT(*) FROM RSVPs g WHERE g.event_id = e.event_id AND g.status = 'going') AS going
         FROM Events e
         JOIN Venues v    ON v.venue_id = e.venue_id
         JOIN ZipCodes z  ON z.zip = v.zip
         LEFT JOIN RSVPs r ON r.event_id = e.event_id AND r.user_id = ?
        WHERE e.host_id = ? OR r.status IN ('going', 'maybe')
        ORDER BY e.starts_at, e.event_id`,
      [userId, userId, userId]
    );
    const all = rows.map((m) => ({
      ...m,
      is_past: Boolean(Number(m.is_past)),
      is_host: Boolean(Number(m.is_host)),
      going: Number(m.going),
      spots_left: m.capacity - Number(m.going),
    }));
    const upcoming = all.filter((m) => !m.is_past);
    res.render('my/meetups', {
      hosting: upcoming.filter((m) => m.is_host),
      attending: upcoming.filter((m) => !m.is_host),
      past: all.filter((m) => m.is_past).reverse().slice(0, 10),   // most recent first
    });
  } catch (err) { next(err); }
});

module.exports = router;
