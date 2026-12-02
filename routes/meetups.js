/*
  Name:       Krishna Santhosh
  Course:     CSC351 Database Management
  Date:       2026-12-02
  Assignment: Semester project
  Purpose:    Meetups: find upcoming meetups near a ZIP code, filtered by type,
              date and whether there is space left, view one meetup with its
              venue, host, details and who is going, RSVP to it, create one,
              and edit or cancel one you host.
*/
const express = require('express');

const { pool, getUser, getOrganizedClubs } = require('../db');
const h = require('../helpers');

const router = express.Router();

const DISTANCES = [5, 10, 25, 50, 100];
const TYPES = ['tournament', 'casual'];
const RSVP_STATUSES = ['going', 'maybe', 'not going'];
const SKILLS = ['beginner', 'intermediate', 'advanced', 'all levels'];
const UNKNOWN_ZIP = "We don't recognize that ZIP code. We currently cover PA, NJ, DE, NY and MD.";

// "2026-12-05" is a real calendar date, or not.
function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// ---------- Find meetups ----------
// Open to everyone. Logged-in users search from their own ZIP by default.

router.get('/', async (req, res, next) => {
  try {
    const me = req.session.userId ? await getUser(req.session.userId) : null;
    const raw = h.clean(req.query, ['zip', 'distance', 'type', 'from', 'space']);
    const filters = {
      zip: raw.zip || (me ? me.zip : ''),
      distance: DISTANCES.includes(Number(raw.distance)) ? Number(raw.distance) : 25,
      type: TYPES.includes(raw.type) ? raw.type : '',
      from: raw.from,
      space: raw.space === 'yes',
    };
    const page = { filters, errors: {}, origin: null, meetups: [], distances: DISTANCES, types: TYPES };

    // Logged out with no ZIP yet: just show the search form.
    if (!filters.zip) return res.render('meetups/index', page);

    const zipError = h.checkZip(filters.zip);
    if (zipError) page.errors.zip = zipError;
    else {
      const [z] = await pool.execute('SELECT zip, city, state, latitude, longitude FROM ZipCodes WHERE zip = ?', [filters.zip]);
      page.origin = z[0] || null;
      if (!page.origin) page.errors.zip = UNKNOWN_ZIP;
    }
    if (filters.from && !isRealDate(filters.from)) page.errors.from = 'Enter a valid date.';
    if (Object.keys(page.errors).length) return res.status(400).render('meetups/index', page);

    // Only future meetups. An optional "from" date and type narrow the list.
    const params = [page.origin.longitude, page.origin.latitude];
    let where = 'e.starts_at > NOW()';
    if (filters.type) { where += ' AND e.event_type = ?'; params.push(filters.type); }
    if (filters.from) { where += ' AND e.starts_at >= ?'; params.push(`${filters.from} 00:00:00`); }
    params.push(filters.distance);

    // Each meetup with its venue, how many people said "going", and the spots
    // left. The LEFT JOIN keeps meetups that nobody has RSVPed to yet (going = 0).
    // HAVING filters on the calculated columns, which WHERE can't see.
    const [meetups] = await pool.query(
      `SELECT e.event_id, e.title, e.starts_at, e.capacity, e.event_type,
              v.name AS venue_name, z.city, z.state, c.name AS club_name,
              ST_Distance_Sphere(POINT(z.longitude, z.latitude), POINT(?, ?)) / 1609.344 AS distance_miles,
              COUNT(r.user_id) AS going,
              e.capacity - COUNT(r.user_id) AS spots_left
         FROM Events e
         JOIN Venues v    ON v.venue_id = e.venue_id
         JOIN ZipCodes z  ON z.zip = v.zip
         LEFT JOIN Clubs c ON c.club_id = e.club_id
         LEFT JOIN RSVPs r ON r.event_id = e.event_id AND r.status = 'going'
        WHERE ${where}
        GROUP BY e.event_id, e.title, e.starts_at, e.capacity, e.event_type,
                 v.name, z.city, z.state, z.longitude, z.latitude, c.name
       HAVING distance_miles <= ?${filters.space ? ' AND spots_left > 0' : ''}
        ORDER BY e.starts_at, e.event_id
        LIMIT 100`,
      params
    );
    page.meetups = meetups.map((m) => ({
      ...m,
      distance_miles: Number(m.distance_miles),
      going: Number(m.going),
      spots_left: Number(m.spots_left),
    }));
    res.render('meetups/index', page);
  } catch (err) { next(err); }
});

// ---------- Create and edit: shared pieces ----------
// The venue list and the clubs the user organizes fill the form's dropdowns.

async function formChoices(userId, keepClubId = null) {
  const [venues] = await pool.execute(
    `SELECT v.venue_id, v.name, z.city, z.state
       FROM Venues v
       JOIN ZipCodes z ON z.zip = v.zip
      ORDER BY v.name`
  );
  const clubs = await getOrganizedClubs(userId);
  // When editing, the meetup's current club stays in the list even if the host
  // is no longer an organizer of it, so saving doesn't silently drop the club.
  if (keepClubId && !clubs.some((c) => c.club_id === keepClubId)) {
    const [[c]] = await pool.execute('SELECT club_id, name FROM Clubs WHERE club_id = ?', [keepClubId]);
    if (c) clubs.push(c);
  }
  return { venues, clubs, skills: SKILLS };
}

// "2026-12-05T18:30" from the browser -> "2026-12-05 18:30:00", or null if it
// isn't a real date and time.
function parseStart(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d, hh, mm] = m.slice(1).map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, hh, mm));
  const real = dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
    && dt.getUTCHours() === hh && dt.getUTCMinutes() === mm;
  return real ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:00` : null;
}

// Reads the meetup form fields from a request body.
function readMeetupForm(body) {
  const v = h.clean(body, ['title', 'event_type', 'starts_at', 'capacity', 'venue_id', 'club_id',
    'time_control', 'rounds', 'rating_cap', 'skill_level']);
  v.title = v.title.replace(/\s+/g, ' ');
  v.boards_provided = body.boards_provided === 'yes';
  return v;
}

// Checks every field of the form. Used by create and edit. `keepClubId` is the
// meetup's current club when editing: keeping it needs no organizer check.
// Returns { errors, startsAt, venueId, clubId }.
async function checkMeetupForm(v, userId, keepClubId = null) {
  const errors = {};

  if (!v.title) errors.title = 'Title is required.';
  else if (v.title.length > 150) errors.title = 'Title can be up to 150 characters.';

  if (!TYPES.includes(v.event_type)) errors.event_type = 'Choose Tournament or Casual meetup.';

  const startsAt = parseStart(v.starts_at);
  if (!v.starts_at) errors.starts_at = 'Date and time are required.';
  else if (!startsAt) errors.starts_at = 'Enter a valid date and time.';
  else {
    const [[future]] = await pool.execute('SELECT CAST(? AS DATETIME) > NOW() AS ok', [startsAt]);
    if (!Number(future.ok)) errors.starts_at = 'The start time must be in the future.';
  }

  if (!/^\d+$/.test(v.capacity)) errors.capacity = 'Capacity must be a whole number.';
  else if (Number(v.capacity) < 2 || Number(v.capacity) > 500) errors.capacity = 'Capacity must be between 2 and 500.';

  const venueId = h.toId(v.venue_id);
  if (!v.venue_id) errors.venue_id = 'Choose a venue.';
  else {
    const [venue] = venueId ? await pool.execute('SELECT venue_id FROM Venues WHERE venue_id = ?', [venueId]) : [[]];
    if (venue.length === 0) errors.venue_id = "That venue doesn't exist.";
  }

  // Only a club's organizers can attach a meetup to it.
  let clubId = null;
  if (v.club_id) {
    clubId = h.toId(v.club_id);
    if (!(keepClubId && clubId === keepClubId)) {
      const [org] = clubId ? await pool.execute(
        "SELECT 1 FROM ClubMembers WHERE club_id = ? AND user_id = ? AND role = 'organizer'",
        [clubId, userId]
      ) : [[]];
      if (org.length === 0) errors.club_id = 'Only organizers of a club can create meetups for it.';
    }
  }

  if (v.event_type === 'tournament') {
    if (!v.time_control) errors.time_control = 'Time control is required.';
    else if (!/^\d{1,3}(\+\d{1,3})?$/.test(v.time_control)) errors.time_control = 'Use minutes, or minutes plus increment, like 15+10.';
    if (!/^\d+$/.test(v.rounds)) errors.rounds = 'Rounds must be a whole number.';
    else if (Number(v.rounds) < 1 || Number(v.rounds) > 12) errors.rounds = 'Rounds must be between 1 and 12.';
    if (v.rating_cap !== '') {
      if (!/^\d+$/.test(v.rating_cap)) errors.rating_cap = 'Rating cap must be a whole number.';
      else if (Number(v.rating_cap) < h.RATING_MIN || Number(v.rating_cap) > h.RATING_MAX) {
        errors.rating_cap = `Rating cap must be between ${h.RATING_MIN} and ${h.RATING_MAX}.`;
      }
    }
  } else if (v.event_type === 'casual') {
    if (!SKILLS.includes(v.skill_level)) errors.skill_level = 'Choose a skill level.';
  }

  return { errors, startsAt, venueId, clubId };
}

// ---------- Create meetup ----------

router.get('/new', h.requireLogin, async (req, res, next) => {
  try {
    const values = {
      title: '', event_type: 'casual', starts_at: '', capacity: '', venue_id: '', club_id: '',
      time_control: '', rounds: '', rating_cap: '', skill_level: 'all levels', boards_provided: false,
    };
    res.render('meetups/new', { values, errors: {}, ...(await formChoices(req.session.userId)) });
  } catch (err) { next(err); }
});

// The meetup and its Tournaments or CasualMeetups row are saved together in one
// transaction, so a meetup can never exist without its type details.
router.post('/', h.requireLogin, async (req, res, next) => {
  let conn;
  try {
    const userId = req.session.userId;
    const v = readMeetupForm(req.body);
    const { errors, startsAt, venueId, clubId } = await checkMeetupForm(v, userId);

    if (Object.keys(errors).length) {
      return res.status(400).render('meetups/new', { values: v, errors, ...(await formChoices(userId)) });
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();
    const [result] = await conn.execute(
      `INSERT INTO Events (title, starts_at, capacity, venue_id, host_id, club_id, event_type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [v.title, startsAt, Number(v.capacity), venueId, userId, clubId, v.event_type]
    );
    const eventId = result.insertId;
    if (v.event_type === 'tournament') {
      await conn.execute(
        'INSERT INTO Tournaments (event_id, time_control, rounds, rating_cap) VALUES (?, ?, ?, ?)',
        [eventId, v.time_control, Number(v.rounds), v.rating_cap === '' ? null : Number(v.rating_cap)]
      );
    } else {
      await conn.execute(
        'INSERT INTO CasualMeetups (event_id, skill_level, boards_provided) VALUES (?, ?, ?)',
        [eventId, v.skill_level, v.boards_provided]
      );
    }
    await conn.commit();

    h.setFlash(req, 'success', 'Meetup created.');
    res.redirect(`/meetups/${eventId}`);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

// ---------- Edit and cancel meetup (host only) ----------
// Only the host can change or cancel a meetup, and only before it starts. The
// type (Tournament or Casual) can't be changed: that would mean moving the row
// between the two subtype tables, so to switch, cancel and create a new one.

// The meetup as stored, with its type details and how many are going.
// `lock` adds FOR UPDATE (used inside a transaction).
async function loadMeetupForEdit(db, id, lock = false) {
  const [rows] = await db.execute(
    `SELECT e.event_id, e.title, e.capacity, e.venue_id, e.club_id, e.host_id, e.event_type,
            DATE_FORMAT(e.starts_at, '%Y-%m-%dT%H:%i') AS starts_local,
            e.starts_at <= NOW() AS is_past,
            t.time_control, t.rounds, t.rating_cap,
            cm.skill_level, cm.boards_provided,
            (SELECT COUNT(*) FROM RSVPs r WHERE r.event_id = e.event_id AND r.status = 'going') AS going
       FROM Events e
       LEFT JOIN Tournaments t    ON t.event_id = e.event_id
       LEFT JOIN CasualMeetups cm ON cm.event_id = e.event_id
      WHERE e.event_id = ?${lock ? ' FOR UPDATE' : ''}`,
    [id]
  );
  if (!rows[0]) return null;
  return { ...rows[0], is_past: Boolean(Number(rows[0].is_past)), going: Number(rows[0].going) };
}

// Values for the form, from the stored meetup.
function valuesFromMeetup(m) {
  return {
    title: m.title,
    event_type: m.event_type,
    starts_at: m.starts_local,
    capacity: String(m.capacity),
    venue_id: String(m.venue_id),
    club_id: m.club_id ? String(m.club_id) : '',
    time_control: m.time_control || '',
    rounds: m.rounds ? String(m.rounds) : '',
    rating_cap: m.rating_cap ? String(m.rating_cap) : '',
    skill_level: m.skill_level || 'all levels',
    boards_provided: Boolean(m.boards_provided),
  };
}

async function renderEdit(res, status, meetup, values, errors, deleteErrors, userId) {
  res.status(status).render('meetups/edit', {
    meetup, values, errors, deleteErrors,
    ...(await formChoices(userId, meetup.club_id)),
  });
}

// Sends the user away with a message unless they host this meetup and it is
// still upcoming. Returns true when the request was handled.
function refuseEdit(req, res, meetup) {
  const back = `/meetups/${meetup.event_id}`;
  if (meetup.host_id !== req.session.userId) {
    h.setFlash(req, 'error', 'Only the host can change this meetup.');
    res.redirect(back);
    return true;
  }
  if (meetup.is_past) {
    h.setFlash(req, 'error', 'That meetup has already started, so it can no longer be changed.');
    res.redirect(back);
    return true;
  }
  return false;
}

router.get('/:id/edit', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const meetup = await loadMeetupForEdit(pool, id);
    if (!meetup) return next();   // 404
    if (refuseEdit(req, res, meetup)) return;
    await renderEdit(res, 200, meetup, valuesFromMeetup(meetup), {}, {}, req.session.userId);
  } catch (err) { next(err); }
});

// The meetup row is locked (FOR UPDATE) while we check and save, the same lock
// RSVPs take, so the capacity can't drop below the number going while someone
// is answering Going at the same moment.
router.post('/:id/edit', h.requireLogin, async (req, res, next) => {
  let conn;
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const userId = req.session.userId;

    conn = await pool.getConnection();
    await conn.beginTransaction();
    const meetup = await loadMeetupForEdit(conn, id, true);
    if (!meetup) { await conn.rollback(); return next(); }   // 404
    if (refuseEdit(req, res, meetup)) { await conn.rollback(); return; }

    const v = readMeetupForm(req.body);
    v.event_type = meetup.event_type;   // the type is fixed
    const { errors, startsAt, venueId, clubId } = await checkMeetupForm(v, userId, meetup.club_id);
    if (!errors.capacity && Number(v.capacity) < meetup.going) {
      errors.capacity = `${meetup.going} ${meetup.going === 1 ? 'person is' : 'people are'} already going, so capacity can't be lower than ${meetup.going}.`;
    }

    if (Object.keys(errors).length) {
      await conn.rollback();
      return await renderEdit(res, 400, meetup, v, errors, {}, userId);
    }

    await conn.execute(
      `UPDATE Events SET title = ?, starts_at = ?, capacity = ?, venue_id = ?, club_id = ? WHERE event_id = ?`,
      [v.title, startsAt, Number(v.capacity), venueId, clubId, id]
    );
    if (meetup.event_type === 'tournament') {
      await conn.execute(
        'UPDATE Tournaments SET time_control = ?, rounds = ?, rating_cap = ? WHERE event_id = ?',
        [v.time_control, Number(v.rounds), v.rating_cap === '' ? null : Number(v.rating_cap), id]
      );
    } else {
      await conn.execute(
        'UPDATE CasualMeetups SET skill_level = ?, boards_provided = ? WHERE event_id = ?',
        [v.skill_level, v.boards_provided, id]
      );
    }
    await conn.commit();

    h.setFlash(req, 'success', 'Meetup updated.');
    res.redirect(`/meetups/${id}`);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

// Cancelling deletes the meetup. The foreign keys are ON DELETE CASCADE, so its
// Tournaments or CasualMeetups row and every RSVP go with it.
router.post('/:id/cancel', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const userId = req.session.userId;
    const meetup = await loadMeetupForEdit(pool, id);
    if (!meetup) return next();   // 404
    if (refuseEdit(req, res, meetup)) return;

    if (h.str(req.body.confirm) !== 'yes') {
      return await renderEdit(res, 400, meetup, valuesFromMeetup(meetup), {},
        { confirm: 'Tick the box to confirm you want to cancel the meetup.' }, userId);
    }

    // The host and start time are checked again in the DELETE itself, so a
    // meetup that started a moment ago is not removed.
    const [result] = await pool.execute(
      'DELETE FROM Events WHERE event_id = ? AND host_id = ? AND starts_at > NOW()',
      [id, userId]
    );
    if (!result.affectedRows) {
      h.setFlash(req, 'error', 'That meetup could not be cancelled.');
      return res.redirect(`/meetups/${id}`);
    }
    h.setFlash(req, 'success', `${meetup.title} was cancelled.`);
    res.redirect('/my/meetups');
  } catch (err) { next(err); }
});

// ---------- Meetup detail ----------
// Open to everyone. Shows the venue, host, club (if any), the tournament or
// casual details, and who is going. Past meetups can still be viewed.

router.get('/:id', async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404

    // JOIN the tables every meetup has; LEFT JOIN the ones it may not have
    // (a club, and whichever subtype table does not apply).
    const [rows] = await pool.execute(
      `SELECT e.event_id, e.title, e.starts_at, e.capacity, e.event_type, e.host_id, e.club_id,
              e.starts_at <= NOW() AS is_past,
              v.venue_id, v.name AS venue_name, v.address, v.venue_type,
              z.city, z.state, z.zip,
              u.first_name AS host_first, u.last_name AS host_last,
              c.name AS club_name,
              t.time_control, t.rounds, t.rating_cap,
              cm.skill_level, cm.boards_provided,
              (SELECT COUNT(*) FROM RSVPs r WHERE r.event_id = e.event_id AND r.status = 'going') AS going
         FROM Events e
         JOIN Venues v    ON v.venue_id = e.venue_id
         JOIN ZipCodes z  ON z.zip = v.zip
         JOIN Users u     ON u.user_id = e.host_id
         LEFT JOIN Clubs c           ON c.club_id = e.club_id
         LEFT JOIN Tournaments t     ON t.event_id = e.event_id
         LEFT JOIN CasualMeetups cm  ON cm.event_id = e.event_id
        WHERE e.event_id = ?`,
      [id]
    );
    if (!rows[0]) return next();   // 404
    const meetup = {
      ...rows[0],
      is_past: Boolean(Number(rows[0].is_past)),
      going: Number(rows[0].going),
      boards_provided: Boolean(rows[0].boards_provided),
    };
    meetup.spots_left = meetup.capacity - meetup.going;

    // People who said going or maybe, with their best rating (a LEFT JOIN, so
    // players with no linked chess account still appear).
    const [attendees] = await pool.execute(
      `SELECT u.user_id, u.first_name, u.last_name, r.status, MAX(ca.rating) AS best_rating
         FROM RSVPs r
         JOIN Users u               ON u.user_id = r.user_id
         LEFT JOIN ChessAccounts ca ON ca.user_id = u.user_id
        WHERE r.event_id = ? AND r.status IN ('going', 'maybe')
        GROUP BY u.user_id, u.first_name, u.last_name, r.status, r.responded_at
        ORDER BY r.status = 'going' DESC, r.responded_at, u.last_name, u.first_name`,
      [id]
    );

    let myRsvp = null;
    if (req.session.userId) {
      const [mine] = await pool.execute(
        'SELECT status FROM RSVPs WHERE event_id = ? AND user_id = ?',
        [id, req.session.userId]
      );
      myRsvp = mine[0] ? mine[0].status : null;
    }

    res.render('meetups/show', {
      meetup,
      attendees,
      myRsvp,
      isHost: req.session.userId === meetup.host_id,
    });
  } catch (err) { next(err); }
});

// ---------- RSVP ----------
// One RSVP per user per meetup (the primary key), so answering again changes
// the existing row. Going is refused when the meetup is full, and nothing can
// change once the meetup has started.

router.post('/:id/rsvp', h.requireLogin, async (req, res, next) => {
  let conn;
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const back = `/meetups/${id}`;
    const status = h.str(req.body.status);
    if (!RSVP_STATUSES.includes(status)) {
      h.setFlash(req, 'error', 'Choose Going, Maybe or Not going.');
      return res.redirect(back);
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // FOR UPDATE locks this meetup's row until we commit, so when two people
    // answer Going at the same moment, the second waits and then sees the
    // first one's spot as taken. Nobody can take the last spot twice.
    const [[event]] = await conn.execute(
      'SELECT event_id, title, capacity, starts_at <= NOW() AS is_past FROM Events WHERE event_id = ? FOR UPDATE',
      [id]
    );
    if (!event) { await conn.rollback(); return next(); }   // 404

    const refuse = async (text) => {
      await conn.rollback();
      h.setFlash(req, 'error', text);
      res.redirect(back);
    };
    if (Number(event.is_past)) return refuse('That meetup has already happened, so RSVPs are closed.');

    if (status === 'going') {
      // Count everyone else who is going. Your own row doesn't count against you,
      // so you can press Going again without being told the meetup is full.
      const [[taken]] = await conn.execute(
        "SELECT COUNT(*) AS n FROM RSVPs WHERE event_id = ? AND status = 'going' AND user_id <> ?",
        [id, req.session.userId]
      );
      if (Number(taken.n) >= event.capacity) return refuse('Sorry, this meetup is full.');
    }

    const [[existing]] = await conn.execute(
      'SELECT status FROM RSVPs WHERE event_id = ? AND user_id = ?',
      [id, req.session.userId]
    );
    if (existing) {
      await conn.execute(
        'UPDATE RSVPs SET status = ? WHERE event_id = ? AND user_id = ?',
        [status, id, req.session.userId]
      );
    } else {
      await conn.execute(
        'INSERT INTO RSVPs (event_id, user_id, status) VALUES (?, ?, ?)',
        [id, req.session.userId, status]
      );
    }
    await conn.commit();

    const text = status === 'going' ? `You're going to ${event.title}.`
      : status === 'maybe' ? `You answered Maybe for ${event.title}.`
      : `You answered Not going for ${event.title}.`;
    h.setFlash(req, 'success', text);
    res.redirect(back);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
});

// Remove your RSVP entirely (not the same as answering "Not going").
router.post('/:id/rsvp/delete', h.requireLogin, async (req, res, next) => {
  try {
    const id = h.toId(req.params.id);
    if (!id) return next();   // 404
    const back = `/meetups/${id}`;

    const [[event]] = await pool.execute(
      'SELECT event_id, starts_at <= NOW() AS is_past FROM Events WHERE event_id = ?',
      [id]
    );
    if (!event) return next();   // 404
    if (Number(event.is_past)) {
      h.setFlash(req, 'error', 'That meetup has already happened, so RSVPs are closed.');
      return res.redirect(back);
    }

    const [result] = await pool.execute(
      'DELETE FROM RSVPs WHERE event_id = ? AND user_id = ?',
      [id, req.session.userId]
    );
    h.setFlash(req, 'info', result.affectedRows ? 'Your RSVP was removed.' : "You hadn't answered for this meetup.");
    res.redirect(back);
  } catch (err) { next(err); }
});

module.exports = router;
